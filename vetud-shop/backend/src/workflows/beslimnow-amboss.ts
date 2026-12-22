import type { PaymentEvent, Payments } from "@ambosstech/payments"
import type { Logger, MedusaContainer } from "@medusajs/framework/types"
import { BigNumber, ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { BESLIMNOW_SECRET_HEADER } from "../api/beslimnow/guard"
import { ambossRequest, beslimnowAmbossClient, type AmbossPayments } from "../lib/amboss-client"
import { ambossAllowedFor, ambossError, getAmbossConfig, PRICED_INVOICE_SECONDS } from "../lib/amboss-config"
import { priceInAsset, pricedAtInvoice, usdValue } from "../lib/amboss-state"
import { getExchangeRates } from "../lib/currencies"
import { BESLIMNOW_MODULE } from "../modules/beslimnow"
import type BeslimnowModuleService from "../modules/beslimnow/service"

/**
 * Amboss for the BeSlimNow pen page (be-slim-now/, on Vercel): its own key and wallet
 * (AMBOSS_BESLIMNOW_API_KEY / _WALLET_ID, else the shop's), and the shop's sandbox rules, testers and
 * webhook. The keys stay on this server; the site asks for an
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

/**
 * Whether this order's buyer may pay with Amboss: off, US orders only (Cash App is a US app), and
 * testers only while the key is a sandbox one.
 */
export async function beslimnowAmbossAvailable(email: string, country: string) {
  return { enabled: ambossAllowedFor(getAmbossConfig(), email, country) }
}

type OpenInput = { order_number: string; attempt: number; return_url: string }

/**
 * Opens the Amboss invoice for one try at paying an order (the same try gives back the same
 * invoice), priced from the order's saved total: one to one in a dollar stablecoin, or in BTC at
 * Amboss's price as it opens (that invoice then lives 15 minutes).
 */
export async function openBeslimnowInvoice(
  input: OpenInput,
  container: MedusaContainer,
  client: AmbossPayments = beslimnowAmbossClient(),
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
  if (!ambossAllowedFor(config, order.email, order.country))
    ambossError("Amboss payment isn't available for this order (Cash App · Bitcoin is for US orders only).")

  const walletId = config.beslimnowWalletId
  const wallet = await ambossRequest("wallet lookup", () => client.wallets.get(walletId), logger)
  if (wallet.id !== walletId) ambossError("Amboss returned a different wallet.")
  if ((wallet.environment.type === "SANDBOX") !== config.sandbox)
    ambossError("The Amboss key and wallet are not from the same environment (sandbox or live).")
  const priced = pricedAtInvoice(wallet.asset.symbol)
  const price = priced ? await ambossRequest("price lookup", () => client.walletPrice(walletId), logger) : null
  if (price && (price.id !== wallet.asset.id || price.precision !== wallet.asset.precision))
    ambossError("Amboss returned a price for a different asset.")
  const seconds = config.invoiceSeconds ?? (priced ? PRICED_INVOICE_SECONDS : undefined)

  const total = new BigNumber(order.total).bigNumber!.toFixed()
  const currency = order.currency.toUpperCase()
  const usd = usdValue(total, currency, currency === "USD" ? {} : await getExchangeRates())
  const transaction = await ambossRequest(
    "invoice",
    () =>
      client.transactions.createReceive({
        wallet_id: walletId,
        amount: priceInAsset(usd, { ...wallet.asset, usd: price?.usd }),
        description: `BeSlimNow order ${order.order_number}`,
        idempotency_key: beslimnowInvoiceKey(order.order_number, input.attempt),
        ...(seconds ? { expires_in_seconds: seconds } : {}),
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
    transaction.wallet_id !== walletId ||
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
  client: Payments = beslimnowAmbossClient(),
): Promise<BeslimnowInvoice> {
  const config = getAmbossConfig()
  if (!config.enabled) ambossError("Amboss payments are off.")
  const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER)
  const transaction = await ambossRequest("invoice lookup", () => client.transactions.findOne(id), logger)
  const key = INVOICE_KEY.exec(transaction.idempotency_key)
  if (transaction.wallet_id !== config.beslimnowWalletId || transaction.direction !== "RECEIVE" || !key)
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
  if (event.event_type !== "payment.completed" || event.wallet_id !== config.beslimnowWalletId)
    return { forwarded: false }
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
