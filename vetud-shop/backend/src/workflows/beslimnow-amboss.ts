import type { PaymentEvent, Payments } from "@ambosstech/payments"
import type { Logger, MedusaContainer } from "@medusajs/framework/types"
import { BigNumber, ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { BESLIMNOW_SECRET_HEADER } from "../api/beslimnow/guard"
import { ambossClient, ambossRequest } from "../lib/amboss-client"
import { ambossAllowedFor, ambossError, DOLLAR_STABLECOINS, getAmbossConfig } from "../lib/amboss-config"
import { toMinorUnits, usdValue } from "../lib/amboss-state"
import { getExchangeRates } from "../lib/currencies"
import { BESLIMNOW_MODULE } from "../modules/beslimnow"
import type BeslimnowModuleService from "../modules/beslimnow/service"

/**
 * Amboss for the BeSlimNow pen page (be-slim-now/, on Vercel): the same account, wallet, sandbox
 * rules and testers as the shop's checkout. The keys stay on this server; the site asks for an
 * invoice here, reads it back here, and decides itself what an order's payment means (like its card
 * payments). The shop's own Amboss orders aren't touched: their invoices carry a payment session.
 *
 * An invoice is tied to its order by its idempotency key, beslimnow:<order number>:<try>, which only
 * this server sets. The amount comes from the saved order, never from the site's request.
 */

const INVOICE_KEY = /^beslimnow:(VP-\d{6}-[A-Z0-9]{4}):(\d{1,4})$/
export const beslimnowInvoiceKey = (orderNumber: string, attempt: number) => `beslimnow:${orderNumber}:${attempt}`

/** The site's own address: return links must lead there, and the webhook is passed on there. */
export function beslimnowSiteUrl(env: NodeJS.ProcessEnv = process.env) {
  return (env.BESLIMNOW_SITE_URL?.trim() || "https://www.beslimnow.com").replace(/\/$/, "")
}

/** One invoice as the site sees it. Statuses are the site's payment statuses. */
export type BeslimnowInvoice = {
  id: string
  order_number: string
  attempt: number
  status: "created" | "paid" | "failed" | "expired"
  /** The order's own total and currency: what this invoice pays for. */
  amount: number
  currency: string
  checkout_url: string | null
  expires_at: string | null
  /** True with a sandbox key: no money moves. */
  test: boolean
}

type Transaction = Awaited<ReturnType<Payments["transactions"]["findOne"]>>

const STATUS = { PENDING: "created", COMPLETED: "paid", FAILED: "failed", EXPIRED: "expired" } as const

async function findOrder(container: MedusaContainer, orderNumber: string) {
  const service = container.resolve<BeslimnowModuleService>(BESLIMNOW_MODULE)
  const [order] = await service.listBeslimnowOrders({ order_number: orderNumber }, { take: 1 })
  if (!order) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No such order.")
  return order
}

function hostedCheckout(value: string | null | undefined, origin: string) {
  try {
    const url = new URL(value ?? "")
    if (url.origin === origin && !url.username && !url.password) return url.href
  } catch {
    // Reported below.
  }
  ambossError("Amboss returned an unexpected checkout address.")
}

function toInvoice(
  transaction: Transaction,
  order: { order_number: string; total: unknown; currency: string },
  attempt: number,
  sandbox: boolean,
  checkoutOrigin: string,
): BeslimnowInvoice {
  return {
    id: transaction.id,
    order_number: order.order_number,
    attempt,
    status: STATUS[transaction.status],
    amount: Number(new BigNumber(order.total as number).numeric),
    currency: order.currency,
    checkout_url: transaction.checkout?.url ? hostedCheckout(transaction.checkout.url, checkoutOrigin) : null,
    expires_at: transaction.expires_at ?? null,
    test: sandbox,
  }
}

/** Whether this order's buyer may pay with Amboss: off, or testers only while the key is a sandbox one. */
export async function beslimnowAmbossAvailable(email: string) {
  return { enabled: ambossAllowedFor(getAmbossConfig(), email) }
}

type OpenInput = { order_number: string; attempt: number; return_url: string }

/**
 * Opens the Amboss invoice for one try at paying an order (the same try gives back the same
 * invoice), priced in the wallet's dollar stablecoin from the order's saved total.
 */
export async function openBeslimnowInvoice(
  input: OpenInput,
  container: MedusaContainer,
  client: Payments = ambossClient(),
): Promise<BeslimnowInvoice> {
  const config = getAmbossConfig()
  if (!config.enabled) ambossError("Amboss payments are off.")
  const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER)

  let back: URL
  try {
    back = new URL(input.return_url)
  } catch {
    ambossError("Invalid return link.")
  }
  if (back.origin !== new URL(beslimnowSiteUrl()).origin || back.pathname !== `/order/${input.order_number}`)
    ambossError("The return link must be the order's own page on the BeSlimNow site.")

  const order = await findOrder(container, input.order_number)
  if (order.status !== "awaiting_payment" || order.paid_at) ambossError("This order has nothing left to pay.")
  if (!ambossAllowedFor(config, order.email)) ambossError("Amboss payment isn't available for this order.")

  const wallet = await ambossRequest("wallet lookup", () => client.wallets.get(config.walletId), logger)
  if (wallet.id !== config.walletId) ambossError("Amboss returned a different wallet.")
  if ((wallet.environment.type === "SANDBOX") !== config.sandbox)
    ambossError("The Amboss key and wallet are not from the same environment (sandbox or live).")
  if (!DOLLAR_STABLECOINS.has(wallet.asset.symbol.toUpperCase()))
    ambossError("This Amboss wallet doesn't hold a US-dollar stablecoin, so it can't price orders.")

  const total = new BigNumber(order.total).bigNumber!.toFixed()
  const currency = order.currency.toUpperCase()
  const usd = usdValue(total, currency, currency === "USD" ? {} : await getExchangeRates())
  const transaction = await ambossRequest(
    "invoice",
    () =>
      client.transactions.createReceive({
        wallet_id: config.walletId,
        amount: toMinorUnits(usd, wallet.asset.precision),
        description: `BeSlimNow order ${order.order_number}`,
        idempotency_key: beslimnowInvoiceKey(order.order_number, input.attempt),
        ...(config.invoiceSeconds ? { expires_in_seconds: config.invoiceSeconds } : {}),
        metadata: {
          beslimnow_order: order.order_number,
          beslimnow_attempt: String(input.attempt),
          ...(config.sandbox ? { amb_sandbox_behavior: config.sandboxBehavior } : {}),
        },
        checkout: { success_url: back.href, return_url: back.href },
      }),
    logger,
  )
  if (
    transaction.wallet_id !== config.walletId ||
    transaction.direction !== "RECEIVE" ||
    transaction.asset.id !== wallet.asset.id ||
    transaction.idempotency_key !== beslimnowInvoiceKey(order.order_number, input.attempt)
  )
    ambossError("Amboss returned an invoice for a different wallet, asset or order.")
  return toInvoice(transaction, order, input.attempt, config.sandbox, config.checkoutOrigin)
}

/** One of the site's invoices with its current status; NOT_FOUND for any other transaction. */
export async function readBeslimnowInvoice(
  id: string,
  container: MedusaContainer,
  client: Payments = ambossClient(),
): Promise<BeslimnowInvoice> {
  const config = getAmbossConfig()
  if (!config.enabled) ambossError("Amboss payments are off.")
  const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER)
  const transaction = await ambossRequest("invoice lookup", () => client.transactions.findOne(id), logger)
  const key = INVOICE_KEY.exec(transaction.idempotency_key)
  if (transaction.wallet_id !== config.walletId || transaction.direction !== "RECEIVE" || !key)
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "No such BeSlimNow invoice.")
  const order = await findOrder(container, key[1])
  return toInvoice(transaction, order, Number(key[2]), config.sandbox, config.checkoutOrigin)
}

/** Whether a verified Amboss webhook is about one of the site's invoices rather than a shop order. */
export const isBeslimnowEvent = (event: PaymentEvent) => typeof event.data.metadata?.beslimnow_order === "string"

/**
 * Passes a verified payment.completed for a BeSlimNow invoice on to the site, which then reads the
 * invoice back from here (it trusts only that), records the payment and sends its emails. Throws when
 * the site can't take it, so Amboss delivers the webhook again.
 */
export async function forwardBeslimnowEvent(event: PaymentEvent, container: MedusaContainer) {
  const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER)
  const config = getAmbossConfig()
  if (event.event_type !== "payment.completed" || event.wallet_id !== config.walletId) return { forwarded: false }
  const secret = process.env.BESLIMNOW_API_SECRET?.trim()
  if (!secret) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "BESLIMNOW_API_SECRET is not set.")
  const res = await fetch(`${beslimnowSiteUrl()}/api/amboss/notify`, {
    method: "POST",
    headers: { "content-type": "application/json", [BESLIMNOW_SECRET_HEADER]: secret },
    body: JSON.stringify({ invoice_id: event.data.id }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null)
  // The site's 4xx is final (not its invoice, or not its order), except 401: the two servers' secrets
  // differ, which a fix on either side cures, so Amboss should keep the webhook coming.
  if (res && !res.ok && res.status >= 400 && res.status < 500 && res.status !== 401) {
    logger.warn(`Amboss payment refused by BeSlimNow (status ${res.status}) event_id=${event.id}`)
    return { forwarded: false }
  }
  if (!res?.ok) {
    logger.warn(
      `Amboss payment for BeSlimNow not passed on (site status ${res?.status ?? "no answer"}) event_id=${event.id}`,
    )
    throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "The BeSlimNow site didn't take the payment yet.")
  }
  logger.info(`Amboss payment passed on to BeSlimNow event_id=${event.id}`)
  return { forwarded: true }
}

const openBeslimnowInvoiceStep = createStep(
  "open-beslimnow-invoice",
  async (input: OpenInput, { container }) => new StepResponse(await openBeslimnowInvoice(input, container)),
)
export const openBeslimnowInvoiceWorkflow = createWorkflow("open-beslimnow-invoice", function (input: OpenInput) {
  return new WorkflowResponse(openBeslimnowInvoiceStep(input))
})

const readBeslimnowInvoiceStep = createStep(
  "read-beslimnow-invoice",
  async (input: { id: string }, { container }) => new StepResponse(await readBeslimnowInvoice(input.id, container)),
)
export const readBeslimnowInvoiceWorkflow = createWorkflow("read-beslimnow-invoice", function (input: { id: string }) {
  return new WorkflowResponse(readBeslimnowInvoiceStep(input))
})

const forwardBeslimnowEventStep = createStep(
  "forward-beslimnow-event",
  async (input: { event: PaymentEvent }, { container }) =>
    new StepResponse(await forwardBeslimnowEvent(input.event, container)),
)
export const forwardBeslimnowEventWorkflow = createWorkflow(
  "forward-beslimnow-event",
  function (input: { event: PaymentEvent }) {
    return new WorkflowResponse(forwardBeslimnowEventStep(input))
  },
)
