import { WebhookVerificationError, type Payments } from "@ambosstech/payments"
import type { MedusaContainer } from "@medusajs/framework/types"
import { BigNumber, ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { processPaymentWorkflow } from "@medusajs/medusa/core-flows"
import { ambossClient } from "../lib/amboss-client"
import { AMBOSS_PROVIDER, ambossError, getAmbossConfig } from "../lib/amboss-config"
import {
  AMBOSS_MAX_EVENTS,
  decimal,
  findAmbossCapture,
  readAmboss,
  sealAmboss,
  type AmbossState,
} from "../lib/amboss-state"
import { AMBOSS_QUEUED_TOLERANCE_SECONDS, verifyAmbossWebhook, type AmbossWebhookInput } from "../lib/amboss-webhook"

type Outcome = "ignored" | "rejected" | "duplicate" | "open" | "review" | "paid"

/**
 * Settles a queued Amboss webhook. The edge middleware already verified it; this verifies the same
 * raw bytes again, then under the session's lock skips an event.id it has already handled (delivery
 * is at-least-once), checks the settlement against the invoice, records it, and captures the order
 * payment once. Only payment.completed changes anything.
 */
export async function reconcileAmboss(
  input: AmbossWebhookInput,
  container: MedusaContainer,
  client: Payments = ambossClient(),
): Promise<{ state: Outcome }> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const config = getAmbossConfig()
  if (!config.enabled) return { state: "ignored" }
  let verified
  try {
    verified = verifyAmbossWebhook(input, client, AMBOSS_QUEUED_TOLERANCE_SECONDS)
  } catch (error) {
    if (error instanceof WebhookVerificationError) {
      // Never retried and never logged in full: only the reason code.
      logger.warn(`Amboss webhook rejected in queue code=${error.code}`)
      return { state: "rejected" }
    }
    throw error
  }
  if (!verified) return { state: "ignored" }
  const event = verified
  const data = event.data
  const sessionId = data.metadata?.payment_session_id
  if (
    event.wallet_id !== config.walletId ||
    (event.environment === "sandbox") !== config.sandbox ||
    data.direction !== "receive" ||
    typeof sessionId !== "string" ||
    !/^payses_[a-zA-Z0-9]+$/.test(sessionId)
  ) {
    logger.info(`Amboss webhook not for a shop order event_id=${event.id}`)
    return { state: "ignored" }
  }
  // Pending, failed and expired invoices change nothing: the "Pay" link opens a fresh invoice.
  if (event.event_type !== "payment.completed") return { state: "open" }

  return container.resolve(Modules.LOCKING).execute(
    `amboss:${sessionId}`,
    async (signal): Promise<{ state: Outcome }> => {
      const payments = container.resolve(Modules.PAYMENT)
      const session = await payments.retrievePaymentSession(sessionId)
      if (session.provider_id !== AMBOSS_PROVIDER) ambossError("The payment session is not an Amboss checkout.")
      const state = readAmboss(session.data, config.webhookSecret)
      if (state.events.includes(event.id)) return { state: "duplicate" }
      if (state.session_id !== session.id || !state.invoices.some((invoice) => invoice.id === data.id)) {
        logger.warn(`Amboss payment for an unknown invoice event_id=${event.id} session_id=${session.id}`)
        return { state: "ignored" }
      }
      const save = async (next: AmbossState, current = session) => {
        if (signal?.aborted) ambossError("Payment reconciliation lost its lock. The webhook will be retried.")
        await payments.updatePaymentSession({
          id: current.id,
          amount: current.amount,
          currency_code: current.currency_code,
          data: { amboss: sealAmboss(next, config.webhookSecret) },
          status: current.status,
        })
      }
      const handled = (next: AmbossState): AmbossState => ({
        ...next,
        events: [...next.events, event.id].slice(-AMBOSS_MAX_EVENTS),
      })

      if (state.settled && state.settled_transaction !== data.id) {
        // A second invoice paid for the same order. Nothing more is credited; refund it by hand.
        logger.warn(
          `Amboss second payment for one order session_id=${session.id} transaction=${data.id}: refund it from the Amboss dashboard`,
        )
        await save(handled(state))
        return { state: "review" }
      }
      // Credit what settled into the wallet (settle_amount), in the invoice's own asset, against what
      // that invoice asked: BTC invoices are each priced as they open.
      const settled = data.settle_amount
      const asked = state.invoices.find((invoice) => invoice.id === data.id)?.amount_minor ?? state.amount_minor
      const matches =
        data.status === "completed" &&
        data.amount?.asset_id === state.asset_id &&
        data.amount?.amount === asked &&
        settled?.asset_id === state.asset_id &&
        typeof settled.amount === "string" &&
        /^\d{1,40}$/.test(settled.amount)
      const review: AmbossState["review"] = !matches
        ? "mismatch"
        : decimal(settled.amount).lt(decimal(asked))
          ? "underpaid"
          : ""
      const next: AmbossState = {
        ...state,
        settled: !review,
        settled_transaction: data.id,
        settle_amount: matches ? settled.amount : "",
        review,
      }
      if (review) {
        logger.warn(`Amboss payment needs review (${review}) session_id=${session.id} transaction=${data.id}`)
        await save(handled(next))
        return { state: "review" }
      }
      // Record the settlement first: the provider's capture checks it. The event id is recorded
      // only after the capture, so a failed attempt is retried rather than skipped.
      await save(next)
      const existing = await payments.listPayments(
        { payment_session_id: session.id },
        { relations: ["captures", "refunds", "payment_session"] },
      )
      if (!findAmbossCapture(next, existing)) {
        const { data: orders } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
          entity: "order_payment_collection",
          fields: ["order.id", "order.status"],
          filters: { payment_collection_id: session.payment_collection_id },
        })
        if (!orders[0]?.order || orders[0].order.status === "canceled")
          ambossError("The paid Amboss checkout needs order review. No payment was captured in Medusa.")
        if (signal?.aborted) ambossError("Payment reconciliation lost its lock. The webhook will be retried.")
        await processPaymentWorkflow(container).run({
          input: { action: "captured", data: { session_id: session.id, amount: session.amount } },
        })
      }
      // The capture may have moved the session on (authorized); keep its status as it now is.
      const latest = await payments.retrievePaymentSession(session.id)
      await save(handled(readAmboss(latest.data, config.webhookSecret)), latest)
      return { state: "paid" }
    },
    { timeout: 30, expire: 120 },
  )
}

const reconcileAmbossStep = createStep(
  "reconcile-amboss",
  async (input: AmbossWebhookInput, { container }) => new StepResponse(await reconcileAmboss(input, container)),
)
export const reconcileAmbossWorkflow = createWorkflow("reconcile-amboss", function (input: AmbossWebhookInput) {
  return new WorkflowResponse(reconcileAmbossStep(input))
})

/** Ships only an Amboss order whose full payment is verified and captured. */
export async function guardAmbossFulfillment(input: { order_id: string }, container: MedusaContainer) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: ["id", "payment_collections.payment_sessions.id", "payment_collections.payment_sessions.provider_id"],
    filters: { id: input.order_id },
  })
  const payments = container.resolve(Modules.PAYMENT)
  for (const collection of data[0]?.payment_collections ?? []) {
    for (const reference of collection?.payment_sessions ?? []) {
      if (!reference || reference.provider_id !== AMBOSS_PROVIDER) continue
      const session = await payments.retrievePaymentSession(reference.id)
      const state = readAmboss(session.data, getAmbossConfig().webhookSecret)
      const rows = await payments.listPayments(
        { payment_session_id: session.id },
        { relations: ["captures", "refunds", "payment_session"] },
      )
      const capture = findAmbossCapture(state, rows)
      if (
        !capture ||
        capture.refunds?.some((refund) => new BigNumber(refund.amount).bigNumber!.gt(0)) ||
        state.session_id !== session.id ||
        !state.settled ||
        state.canceled ||
        state.review
      )
        ambossError("The Amboss payment is awaiting verified settlement. Fulfillment and shipping are on hold.")
    }
  }
  return { allowed: true }
}
const guardAmbossFulfillmentStep = createStep(
  "guard-amboss-fulfillment",
  async (input: { order_id: string }, { container }) =>
    new StepResponse(await guardAmbossFulfillment(input, container)),
)
export const guardAmbossFulfillmentWorkflow = createWorkflow(
  "guard-amboss-fulfillment",
  function (input: { order_id: string }) {
    return new WorkflowResponse(guardAmbossFulfillmentStep(input))
  },
)
