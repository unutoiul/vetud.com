import type { PaymentDTO } from "@medusajs/framework/types"
import { BigNumber } from "@medusajs/framework/utils"
import { createHmac, timingSafeEqual } from "node:crypto"
import { AMBOSS_PROVIDER, ambossError, DOLLAR_STABLECOINS } from "./amboss-config"

/**
 * One hosted invoice. An invoice lives minutes, so a session may need a fresh one. amount_minor is
 * what that invoice asks, as Amboss created it: a BTC invoice is priced when it opens, so each one
 * may differ. Invoices saved before 2026-12-23 have none and use the session's amount_minor.
 */
export type AmbossInvoice = {
  id: string
  key: string
  checkout_url: string
  expires_at: string | null
  amount_minor?: string
}

/** Server-written session state, sealed with a key derived from the webhook secret. */
export type AmbossState = {
  session_id: string
  /** The order total and currency, exactly as Medusa holds them. */
  amount: string
  currency: string
  /** The US-dollar value the invoice was priced from. */
  usd: string
  wallet_id: string
  asset_id: string
  asset_symbol: string
  /** Read from the wallet when the session started, never assumed. */
  precision: number
  /**
   * What the shopper pays, in the asset's smallest unit: exact for a dollar stablecoin; for BTC the
   * price when checkout started, and each invoice is priced again when it opens.
   */
  amount_minor: string
  sandbox: boolean
  redirect_token: string
  invoices: AmbossInvoice[]
  /** Webhook event ids already acted on: delivery is at-least-once. */
  events: string[]
  settled: boolean
  settled_transaction: string
  /** What Amboss settled into the wallet (event.data.settle_amount), in the asset's smallest unit. */
  settle_amount: string
  canceled: boolean
  review: "" | "underpaid" | "mismatch"
  mac?: string
}

export const AMBOSS_MAX_INVOICES = 20
export const AMBOSS_MAX_EVENTS = 50

type Decimal = NonNullable<BigNumber["bigNumber"]>

export function decimal(value: string): Decimal {
  if (!/^\d{1,40}(?:\.\d{1,80})?$/.test(value)) ambossError("Invalid payment amount.")
  return new BigNumber(value).bigNumber!
}

/** A whole amount in the asset's smallest unit, as Amboss sends and expects it: a string, never a number. */
export function minorUnits(value: unknown): string {
  if (typeof value !== "string" || !/^\d{1,40}$/.test(value)) ambossError("Invalid Amboss amount.")
  return value
}

/** The order total in US dollars, from the shop's rates (1 USD = rates[currency]). */
export function usdValue(amount: string, currency: string, rates: Record<string, number>): Decimal {
  const total = decimal(amount)
  if (currency.toLowerCase() === "usd") return total
  const rate = rates[currency.toLowerCase()]
  if (typeof rate !== "number" || !Number.isFinite(rate) || rate <= 0)
    ambossError(`Cash App payment isn't available for ${currency.toUpperCase()} orders right now. Try again later.`)
  return total.div(decimal(String(rate)))
}

/** US dollars in the asset's smallest unit, rounded up so the shop never receives less than the order total. */
export function toMinorUnits(usd: Decimal, precision: number): string {
  if (!Number.isInteger(precision) || precision < 0 || precision > 18)
    ambossError("The Amboss wallet reported an invalid precision.")
  const value = usd.shiftedBy(precision).integerValue(2) // 2 = BigNumber.ROUND_CEIL
  if (!value.isFinite() || !value.gt(0)) ambossError("The order total is too small to pay with Amboss.")
  return value.toFixed(0)
}

/**
 * The order's dollar value in the wallet's asset, in its smallest unit, rounded up: one to one for
 * a dollar stablecoin, otherwise at Amboss's USD price for one whole unit (BTC: $49,115.68 makes
 * $59.25 into 120634 sats). Precision and price always come from Amboss, never from here.
 */
export function priceInAsset(usd: Decimal, asset: { symbol: string; precision: number; usd?: string | null }) {
  if (DOLLAR_STABLECOINS.has(asset.symbol.toUpperCase())) return toMinorUnits(usd, asset.precision)
  const price = asset.usd
  if (typeof price !== "string" || !/^\d{1,20}(?:\.\d{1,40})?$/.test(price) || !decimal(price).gt(0))
    ambossError("Amboss has no price for this wallet's currency right now. Try again in a moment.")
  return toMinorUnits(usd.div(decimal(price)), asset.precision)
}

/** Whether an invoice in this asset is priced when it opens (BTC) rather than fixed in dollars. */
export const pricedAtInvoice = (symbol: string) => !DOLLAR_STABLECOINS.has(symbol.toUpperCase())

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`
  if (value && typeof value === "object")
    return `{${Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, item]) => `${JSON.stringify(key)}:${canonical(item)}`)
      .join(",")}}`
  return JSON.stringify(value)
}

/** A separate key for the shop's own seals, so the webhook secret itself signs nothing here. */
function stateKey(secret: string) {
  if (!secret) ambossError("Amboss payments are not set up.")
  return createHmac("sha256", secret).update("vetud:amboss:session-state").digest()
}

const sign = (secret: string, data: string) => createHmac("sha256", stateKey(secret)).update(data).digest("hex")

function same(a: string, b: string) {
  return a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
}

/** The capability in the "Pay" link: only someone who saw this session's data can open its invoice. */
export const ambossRedirectToken = (sessionId: string, secret: string) => sign(secret, `redirect:${sessionId}`)

export function validAmbossToken(sessionId: string, token: string, secret: string) {
  return /^[a-f0-9]{64}$/.test(token) && same(token, ambossRedirectToken(sessionId, secret))
}

export function sealAmboss(state: AmbossState, secret: string): AmbossState {
  const { mac: _mac, ...data } = state
  return { ...data, mac: sign(secret, canonical(data)) }
}

export function readAmboss(data: Record<string, unknown> | null | undefined, secret: string): AmbossState {
  const state = data?.amboss as AmbossState | undefined
  if (!state || typeof state.mac !== "string" || !/^[a-f0-9]{64}$/.test(state.mac))
    ambossError("The Amboss payment is invalid. Choose payment again.")
  if (!same(state.mac, sealAmboss(state, secret).mac!))
    ambossError("The Amboss payment was modified. Choose payment again.")
  return state
}

/** Session status stays authorized after a native capture, so look at the payment ledger. */
export function findAmbossCapture(state: AmbossState, payments: PaymentDTO[]) {
  return payments.find(
    (payment) =>
      payment.provider_id === AMBOSS_PROVIDER &&
      payment.payment_session?.id === state.session_id &&
      !!payment.captured_at &&
      !payment.canceled_at &&
      payment.currency_code.toUpperCase() === state.currency &&
      new BigNumber(payment.amount).bigNumber!.eq(decimal(state.amount)) &&
      (payment.captures ?? [])
        .reduce((sum, capture) => sum.plus(new BigNumber(capture.amount).bigNumber!), decimal("0"))
        .eq(decimal(state.amount)),
  )
}
