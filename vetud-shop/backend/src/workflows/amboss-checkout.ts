import type { MedusaContainer } from "@medusajs/framework/types"
import { BigNumber, ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { ambossClient, ambossRequest, type AmbossPayments } from "../lib/amboss-client"
import {
  AMBOSS_PROVIDER,
  ambossAllowedFor,
  ambossCountryAllowed,
  ambossError,
  getAmbossConfig,
  PRICED_INVOICE_SECONDS,
} from "../lib/amboss-config"
import {
  AMBOSS_MAX_INVOICES,
  decimal,
  minorUnits,
  priceInAsset,
  pricedAtInvoice,
  readAmboss,
  sealAmboss,
  validAmbossToken,
  type AmbossState,
} from "../lib/amboss-state"

type Input = { session_id: string; token: string; country?: string }

/** An open invoice is reused while it has at least this long left to pay. */
const REUSE_MARGIN_MS = 30_000

function hostedCheckout(value: string | null | undefined, origin: string) {
  let url: URL
  try {
    url = new URL(value ?? "")
  } catch {
    ambossError("Amboss returned no checkout page.")
  }
  if (url.origin !== origin || url.username || url.password) ambossError("Unexpected Amboss checkout address.")
  return url.href
}

/**
 * Opens the hosted invoice for a placed, unpaid order: reuses the open one, or creates a fresh one
 * when the last expired or failed. A BTC invoice is priced at Amboss's price as it opens and lives
 * 15 minutes. A signed token (from the session data) is required.
 */
export async function ambossCheckout(
  input: Input,
  container: MedusaContainer,
  client: AmbossPayments = ambossClient(),
) {
  const config = getAmbossConfig()
  if (!config.enabled || !/^payses_[a-zA-Z0-9]+$/.test(input.session_id))
    ambossError("This payment link is unavailable.")
  if (!validAmbossToken(input.session_id, input.token, config.webhookSecret)) ambossError("Invalid payment link.")
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  return container.resolve(Modules.LOCKING).execute(
    `amboss:${input.session_id}`,
    async (signal) => {
      const payments = container.resolve(Modules.PAYMENT)
      const session = await payments.retrievePaymentSession(input.session_id)
      if (session.provider_id !== AMBOSS_PROVIDER) ambossError("Invalid payment link.")
      const state = readAmboss(session.data, config.webhookSecret)
      if (
        state.session_id !== session.id ||
        state.wallet_id !== config.walletId ||
        state.sandbox !== config.sandbox ||
        !decimal(state.amount).eq(new BigNumber(session.amount).bigNumber!) ||
        state.currency.toLowerCase() !== session.currency_code.toLowerCase()
      )
        ambossError("This payment has changed. Check your order before paying.")
      if (state.canceled || state.review || ["canceled", "error"].includes(session.status))
        ambossError("This payment needs review. Contact us before paying again.")
      const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "order_payment_collection",
        fields: [
          "order.id",
          "order.display_id",
          "order.status",
          "order.email",
          "order.total",
          "order.currency_code",
          "order.shipping_address.country_code",
        ],
        filters: { payment_collection_id: session.payment_collection_id },
      })
      const order = data[0]?.order
      if (
        !order ||
        order.status === "canceled" ||
        !decimal(state.amount).eq(new BigNumber(order.total).bigNumber!) ||
        order.currency_code.toLowerCase() !== state.currency.toLowerCase()
      )
        ambossError("The order is unavailable or its total changed.")
      const shipping = order.shipping_address?.country_code?.toLowerCase() ?? ""
      const country = /^[a-z]{2}$/.test(input.country ?? "")
        ? input.country
        : /^[a-z]{2}$/.test(shipping)
          ? shipping
          : "us"
      const confirmed = new URL(`/${country}/order/confirmed`, config.storefrontUrl)
      confirmed.searchParams.set("id", order.id)
      // Paid already: back to the order, never a second invoice.
      if (state.settled) return { url: confirmed.href }
      if (!ambossCountryAllowed(shipping))
        ambossError("Cash App · Bitcoin is only available for US deliveries. Contact us to pay another way.")
      if (!ambossAllowedFor(config, order.email, shipping)) ambossError("Amboss payment isn't available for this order.")

      const last = state.invoices.at(-1)
      if (last) {
        const current = await ambossRequest("invoice lookup", () => client.transactions.findOne(last.id), logger)
        // Paid: the verified webhook marks the order paid. Open: send the shopper back to it.
        if (current.status === "COMPLETED") return { url: confirmed.href }
        if (
          current.status === "PENDING" &&
          (!current.expires_at || Date.parse(current.expires_at) - Date.now() > REUSE_MARGIN_MS)
        )
          return { url: hostedCheckout(last.checkout_url, config.checkoutOrigin) }
      }
      if (state.invoices.length >= AMBOSS_MAX_INVOICES)
        ambossError("This order has had too many payment attempts. Contact us and we'll help you finish it.")

      // A stablecoin invoice asks the amount fixed at checkout; a BTC one is priced now.
      const priced = pricedAtInvoice(state.asset_symbol)
      let amount = state.amount_minor
      if (priced) {
        const price = await ambossRequest("price lookup", () => client.walletPrice(state.wallet_id), logger)
        if (price.id !== state.asset_id || price.precision !== state.precision)
          ambossError("The Amboss wallet's currency changed. Contact us before paying.")
        amount = priceInAsset(decimal(state.usd), {
          symbol: state.asset_symbol,
          precision: state.precision,
          usd: price.usd,
        })
      }
      const seconds = config.invoiceSeconds ?? (priced ? PRICED_INVOICE_SECONDS : undefined)
      // The same key after a crash returns the same invoice instead of a second one.
      const key = `${session.id}:${state.invoices.length + 1}`
      const transaction = await ambossRequest(
        "invoice",
        () =>
          client.transactions.createReceive({
            wallet_id: state.wallet_id,
            amount,
            description: `Vetud Peptides order #${order.display_id}`,
            idempotency_key: key,
            ...(seconds ? { expires_in_seconds: seconds } : {}),
            metadata: {
              payment_session_id: session.id,
              order_id: order.id,
              ...(state.sandbox ? { amb_sandbox_behavior: config.sandboxBehavior } : {}),
            },
            checkout: { success_url: confirmed.href, return_url: confirmed.href },
          }),
        logger,
      )
      if (
        transaction.wallet_id !== state.wallet_id ||
        transaction.direction !== "RECEIVE" ||
        transaction.asset.id !== state.asset_id ||
        transaction.asset.precision !== state.precision
      )
        ambossError("Amboss returned an invoice for a different wallet or asset.")
      // What this invoice really asks (after a crash, the same key returns the invoice made before).
      const asked = minorUnits(transaction.amount?.full_amount)
      if (!priced && asked !== state.amount_minor) ambossError("Amboss returned an invoice for a different amount.")
      const url = hostedCheckout(transaction.checkout?.url, config.checkoutOrigin)
      const next: AmbossState = {
        ...state,
        invoices: [
          ...state.invoices,
          {
            id: transaction.id,
            key,
            checkout_url: url,
            expires_at: transaction.expires_at ?? null,
            amount_minor: asked,
          },
        ],
      }
      if (signal?.aborted) ambossError("Opening the payment took too long. Try again.")
      await payments.updatePaymentSession({
        id: session.id,
        amount: session.amount,
        currency_code: session.currency_code,
        data: { amboss: sealAmboss(next, config.webhookSecret) },
        status: session.status,
      })
      if (transaction.status !== "PENDING") ambossError("The payment page could not be opened. Try again in a moment.")
      return { url }
    },
    { timeout: 30, expire: 120 },
  )
}

const ambossCheckoutStep = createStep(
  "amboss-checkout",
  async (input: Input, { container }) => new StepResponse(await ambossCheckout(input, container)),
)
export const ambossCheckoutWorkflow = createWorkflow("amboss-checkout", function (input: Input) {
  return new WorkflowResponse(ambossCheckoutStep(input))
})
