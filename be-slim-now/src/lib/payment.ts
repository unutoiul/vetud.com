import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"
import { CONTACTS, SITE } from "@/config/site"
import { AMBOSS, ambossAvailable, openInvoice, readInvoice, stillOpen, toPayment as ambossPayment } from "@/lib/amboss"
import {
  collectConfig,
  createPayment,
  fiatCurrencies,
  findPayment,
  methodCountries,
  readyMethods,
  registerPayer,
  type CollectConfig,
  type Payment,
} from "@/lib/collectnexchange"
import { databaseReady, updateOrderRow, type SavedOrder } from "@/lib/db"
import { sendTemplate } from "@/lib/email/send"
import { paidAdminVariables, paidVariables } from "@/lib/email/templates"

/**
 * Paying for an order online: by card through Collect&Exchange's payment page, or with crypto through
 * Amboss, the shop's checkout (lib/amboss.ts), or with the owner's Wise link (WISE in config/site.ts),
 * after which the buyer uploads the receipt (lib/receipts.ts). The buyer picks one on the order page.
 *
 * 1. POST /api/order saves the order and sends the buyer to /order/<number>?key=… (also in their email).
 * 2. That page opens a payment (startPayment) and forwards them to the provider's page.
 * 3. The provider reports the result (Collect&Exchange to /api/collectnexchange/webhook, Amboss through
 *    the shop's server to /api/amboss/notify); the order page also asks for it when the buyer comes
 *    back. Whichever is first records it (recordPayment) and sends the emails.
 *
 * A payment can't be reused once it failed or expired, so every new try gets its own reference: the
 * order number, then "<number>-2", "<number>-3"… Both providers share the count.
 *
 * Online payment is off without the provider's two values and the shop connection, and not offered
 * where the provider can't take the buyer's currency. Those orders are paid the old way: with the
 * details in the confirmation email.
 */

const MAX_ATTEMPTS = 25

const REFERENCE = /^(VP-\d{6}-[A-Z0-9]{4})(?:-(\d{1,3}))?$/

export const referenceOf = (orderNumber: string, attempt: number) =>
  attempt === 1 ? orderNumber : `${orderNumber}-${attempt}`

/** "VP-261216-AB2C-3" → that order's third try; null when the reference isn't one of ours. */
export function parseReference(reference: string) {
  const match = REFERENCE.exec(reference)
  return match ? { orderNumber: match[1], attempt: Number(match[2] ?? 1) } : null
}

/**
 * While the site runs on a test terminal (no real money), only these buyers are offered online
 * payment; everyone else orders as before. Comma-separated; empty for real payments.
 */
const testers = () =>
  (process.env.COLLECTNEXCHANGE_TEST_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)

const isTester = (email: string) => testers().includes(email.toLowerCase())

function ready(): CollectConfig | null {
  return databaseReady() ? collectConfig() : null
}

// ── The order page's link ────────────────────────────────────────────────────────────────────────

const sign = (orderNumber: string) =>
  createHmac("sha256", process.env.BESLIMNOW_API_SECRET?.trim() ?? "")
    .update(`beslimnow:order:${orderNumber}`)
    .digest("base64url")

/** The order's own page. The key is what opens it, so nobody can look up orders by guessing numbers. */
export const orderPageUrl = (orderNumber: string) =>
  `${SITE.url}/order/${orderNumber}?${new URLSearchParams({ key: sign(orderNumber) })}`

export function isValidOrderKey(orderNumber: string, key: unknown) {
  if (!process.env.BESLIMNOW_API_SECRET?.trim() || typeof key !== "string") return false
  const expected = Buffer.from(sign(orderNumber))
  const given = Buffer.from(key)
  return expected.length === given.length && timingSafeEqual(expected, given)
}

// ── Which methods a buyer can use ────────────────────────────────────────────────────────────────

/** Work in every country, so their country list isn't checked. */
const EVERYWHERE = new Set(["card", "apple_pay", "google_pay", "paypal"])

const CACHE_MS = 10 * 60 * 1000
const cache = new Map<string, { at: number; value: Promise<unknown> }>()

/** The provider's lists change rarely: each is asked for at most every ten minutes per server. */
function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value as Promise<T>
  const value = load()
  cache.set(key, { at: Date.now(), value })
  value.catch(() => cache.delete(key))
  return value
}

/**
 * The methods this buyer can pay with, cards first. An empty list means online payment works but the
 * provider's own page decides the method; null means it can't be paid online.
 */
async function methodsFor(config: CollectConfig, currency: string, country: string): Promise<string[] | null> {
  const all = await cached(`${config.terminal}:methods`, () => readyMethods(config))
  if (!all.length) {
    const currencies = await cached("currencies", () => fiatCurrencies(config))
    return currencies.includes(currency) ? [] : null
  }
  const schemes = [...new Set(all.filter((method) => method.currency === currency).map((m) => m.payment_scheme))]
  const usable = await Promise.all(
    schemes.map(async (scheme) => {
      if (EVERYWHERE.has(scheme)) return true
      const countries = await cached(`${config.terminal}:${scheme}:${currency}`, () =>
        methodCountries(config, scheme, currency),
      )
      return !countries.length || countries.includes(country)
    }),
  )
  const methods = schemes.filter((_, index) => usable[index])
  return methods.length ? methods.sort((a, b) => Number(b === "card") - Number(a === "card")) : null
}

type Buyer = { email: string; currency: string; country: string }

/**
 * Card payments (Collect&Exchange) are off for now (owner, 2026-12-23): buyers pay with Wise, or
 * Cash App for US deliveries. Set back to true to offer cards again; nothing else needs changing.
 */
const CARDS_ON = false

/** Collect&Exchange's methods for this buyer, with every reason they may be off. Never throws. */
async function cardMethods({ email, currency, country }: Buyer): Promise<string[] | null> {
  const config = ready()
  if (!CARDS_ON || !config || (testers().length && !isTester(email))) return null
  try {
    return await methodsFor(config, currency, country)
  } catch (error) {
    console.error("[payment] asking for the payment methods failed", error)
    return null
  }
}

/** Paying with the owner's Wise link, then uploading the receipt on the order page (no provider page). */
export const WISE_METHOD = "wise"

/** Whether Wise is the only way this order can be paid: its email then shows the Wise QR code. */
export const onlyWise = (methods: string[] | null) => methods?.length === 1 && methods[0] === WISE_METHOD

/**
 * Everything this buyer can pay with: Collect&Exchange's methods, then "amboss" when the shop's
 * Amboss takes them, then "wise". Null when the order can't be paid online. Never throws: an order must not fail
 * on this.
 */
export async function paymentMethods(buyer: Buyer): Promise<string[] | null> {
  const [cards, amboss] = await Promise.all([cardMethods(buyer), databaseReady() && ambossAvailable(buyer.email, buyer.country)])
  // Wise works for every order the order page can read back (owner, 2026-12-23): it's last, after
  // the methods that confirm themselves.
  const wise = databaseReady() ? [WISE_METHOD] : []
  if (!amboss && !wise.length) return cards
  // Next to another method, "the provider's page decides" needs a button of its own: the card one.
  return [...(cards ? (cards.length ? cards : ["card"]) : []), ...(amboss ? [AMBOSS] : []), ...wise]
}

// ── Opening a payment ────────────────────────────────────────────────────────────────────────────

/** What the order page shows. */
export type OrderPaymentState = "unpaid" | "pending" | "failed" | "paid" | "closed"

const stateOf = (status: Payment["status"]): OrderPaymentState =>
  ({
    created: "unpaid",
    pending: "pending",
    paid: "paid",
    refunded: "closed",
    failed: "failed",
    expired: "failed",
    canceled: "failed",
  })[status] as OrderPaymentState

/** What our own record already settles, or null when the provider has to be asked. */
function settledState(order: SavedOrder): OrderPaymentState | null {
  if (order.status === "cancelled" || order.payment_status === "refunded") return "closed"
  if (order.paid_at || order.status !== "awaiting_payment") return "paid"
  return null
}

/** Where the order's payment stands right now, recording a result the webhook hasn't delivered yet. */
export async function paymentState(order: SavedOrder): Promise<OrderPaymentState> {
  const settled = settledState(order)
  if (settled) return settled
  if (order.payment_provider === AMBOSS) return ambossState(order)
  const attempt = order.payment_attempts
  const config = ready()
  if (!attempt || !config) return "unpaid"
  try {
    const payment = await findPayment(config, referenceOf(order.order_number, attempt))
    if (!payment) return "unpaid"
    if (payment.status !== order.payment_status) await recordPayment(order, attempt, payment)
    return stateOf(payment.status)
  } catch (error) {
    console.error(`[payment ${order.order_number}] reading its status failed`, error)
    return order.payment_status ? stateOf(order.payment_status) : "unpaid"
  }
}

type Started = { checkoutUrl: string } | { state: OrderPaymentState }

/**
 * Opens the order's payment page: the one that is still open, or a new try. Returns the address, or
 * the state when there is nothing left to pay. Throws when the provider can't open one.
 */
export async function startPayment(order: SavedOrder, scheme: string | undefined): Promise<Started> {
  const settled = settledState(order)
  if (settled) return { state: settled }
  if (scheme === AMBOSS) return startAmboss(order)
  // Wise has no payment page to open: the order page shows the QR code and takes the receipt.
  if (scheme === WISE_METHOD) return { state: "unpaid" }
  const config = ready()
  const methods = await cardMethods(order)
  if (!config || !methods) throw new Error("Online payment is off for this order")
  // Without a choice, take the first method: left open, the provider could pick a local one for everybody.
  const method = scheme && methods.includes(scheme) ? scheme : methods[0]

  let payer: string | undefined
  for (let attempt = Math.max(order.payment_attempts, 1); attempt <= MAX_ATTEMPTS; attempt++) {
    const reference = referenceOf(order.order_number, attempt)
    let payment = attempt <= order.payment_attempts ? await findPayment(config, reference) : null
    if (!payment) {
      payer ??= await registerPayer(config, order)
      payment = await createPayment(config, {
        payer,
        amount: order.total,
        currency: order.currency,
        country: order.country,
        reference,
        scheme: method,
        returnUrl: orderPageUrl(order.order_number),
        webhookUrl: `${SITE.url}/api/collectnexchange/webhook`,
      })
    }
    // A test terminal "pays" without money, so it must never be reachable for a real buyer.
    if (payment.test && !isTester(order.email))
      throw new Error("This is a test terminal: list its testers in COLLECTNEXCHANGE_TEST_EMAILS")

    const open = payment.status === "created" || payment.status === "pending"
    const otherMethod = payment.status === "created" && payment.scheme && method && payment.scheme !== method
    if (open && otherMethod) continue

    await recordPayment(order, attempt, payment)
    if (open && payment.checkoutUrl) return { checkoutUrl: payment.checkoutUrl }
    if (payment.status === "paid" || payment.status === "refunded") return { state: stateOf(payment.status) }
  }
  throw new Error(`No payment could be opened after ${MAX_ATTEMPTS} tries`)
}

// ── Amboss ───────────────────────────────────────────────────────────────────────────────────────

/** The latest Amboss invoice's state, recorded when it changed. */
async function ambossState(order: SavedOrder): Promise<OrderPaymentState> {
  if (!order.payment_id) return "unpaid"
  try {
    const invoice = await readInvoice(order.payment_id)
    if (!invoice) return "unpaid"
    const payment = ambossPayment(invoice, referenceOf(order.order_number, invoice.attempt))
    if (payment.status !== order.payment_status) await recordPayment(order, invoice.attempt, payment)
    return stateOf(payment.status)
  } catch (error) {
    console.error(`[payment ${order.order_number}] reading its Amboss status failed`, error)
    return order.payment_status ? stateOf(order.payment_status) : "unpaid"
  }
}

/** Sends the buyer back to the open Amboss invoice, or opens one for a new try. */
async function startAmboss(order: SavedOrder): Promise<Started> {
  if (!(await ambossAvailable(order.email, order.country))) throw new Error("Amboss is off for this order")
  if (order.payment_provider === AMBOSS && order.payment_id) {
    const current = await readInvoice(order.payment_id)
    if (current) {
      const payment = ambossPayment(current, referenceOf(order.order_number, current.attempt))
      if (payment.status !== order.payment_status) await recordPayment(order, current.attempt, payment)
      if (payment.status === "paid") return { state: "paid" }
      if (stillOpen(current)) return { checkoutUrl: current.checkout_url! }
    }
  }
  const attempt = order.payment_attempts + 1
  if (attempt > MAX_ATTEMPTS) throw new Error(`No payment could be opened after ${MAX_ATTEMPTS} tries`)
  const invoice = await openInvoice(order.order_number, attempt, orderPageUrl(order.order_number))
  const payment = ambossPayment(invoice, referenceOf(order.order_number, attempt))
  await recordPayment(order, attempt, payment)
  if (payment.status === "paid") return { state: "paid" }
  if (!stillOpen(invoice)) throw new Error(`Amboss opened invoice ${invoice.id} as ${invoice.status}`)
  return { checkoutUrl: invoice.checkout_url! }
}

// ── A result came in ─────────────────────────────────────────────────────────────────────────────

/** Whether the payment is for exactly this order: our terminal, the full total, the right currency. */
export function matchesOrder(order: SavedOrder, payment: Payment) {
  const terminal = payment.provider === "amboss" ? AMBOSS : collectConfig()?.terminal
  return (
    payment.terminal === terminal &&
    parseReference(payment.reference)?.orderNumber === order.order_number &&
    payment.amount === order.total &&
    payment.currency === order.currency
  )
}

/**
 * Saves a payment's status. The first time an order is paid, the buyer gets a receipt and the owner
 * the go-ahead to ship. A second payment for the same order (two tries, both completed) is only
 * reported to the owner, who has to refund one.
 */
export async function recordPayment(order: SavedOrder, attempt: number, payment: Payment) {
  if (!matchesOrder(order, payment))
    throw new Error(`Payment ${payment.id} doesn't match order ${order.order_number}: ${JSON.stringify(payment)}`)
  const saved = await updateOrderRow(order.order_number, {
    payment: { provider: payment.provider, id: payment.id, attempt, status: payment.status },
  })
  if (payment.status !== "paid") return
  const twice = !saved.first_paid && saved.order.payment_id !== payment.id
  if (!saved.first_paid && !twice) return

  console.info(`[payment ${order.order_number}] ${twice ? "paid AGAIN" : "paid"}: ${payment.amount} ${payment.currency}`)
  const emails = [
    sendTemplate({
      template: "payment-admin",
      to: process.env.STORE_OWNER_EMAIL || CONTACTS.email,
      variables: paidAdminVariables(order, payment, twice),
      replyTo: order.email,
    }),
    ...(twice
      ? []
      : [
          sendTemplate({
            template: "payment-received",
            to: order.email,
            variables: paidVariables(order),
            replyTo: CONTACTS.email,
          }),
        ]),
  ]
  // The payment is saved by now, so a failed email is only logged: asking the provider to send the
  // webhook again wouldn't send the email again.
  for (const email of await Promise.allSettled(emails))
    if (email.status === "rejected") console.error(`[payment ${order.order_number}] email failed`, email.reason)
}
