import type { HttpTypes } from "@medusajs/types"

/** BlueSnap (Payroc): cards, Apple Pay and Google Pay, paid on this site with BlueSnap's secure fields. */
export const BLUESNAP_PROVIDER_ID = "pp_bluesnap_card"

export type BlueSnapConfig = {
  enabled: boolean
  sandbox: boolean
  currencies: string[]
  capture: "manual" | "automatic"
  wallets_enabled: boolean
  three_d_secure: boolean
  display_name: string
  merchant_country: string
  /** Only test checkouts (BLUESNAP_TEST_EMAILS) get card payment; ask the cart's own config. */
  testers_only?: boolean
}

/** What the card form sends with the order: BlueSnap's one-time token and a description of the card. */
export type BlueSnapToken = {
  pf_token: string
  payment_method: "card" | "wallet"
  card_brand?: string
  card_last4?: string
  three_ds_reference_id?: string
}

export type BlueSnapSession = {
  id: string
  sandbox: boolean
  amount: number
  currency: string
  wallets: boolean
  threeDSecure: boolean
  displayName: string
  merchantCountry: string
  automaticCapture: boolean
}

export function blueSnapAvailable(config: BlueSnapConfig | null, currency: string) {
  return config?.enabled === true && config.currencies.includes(currency.toLowerCase())
}

/** The cart's BlueSnap session, only while it is for exactly the cart's total. */
export function readBlueSnapSession(cart: HttpTypes.StoreCart): BlueSnapSession | null {
  const session = cart.payment_collection?.payment_sessions?.find((item) => item.provider_id === BLUESNAP_PROVIDER_ID)
  const data = session?.data
  if (
    !session ||
    !data ||
    typeof data.bluesnap_state !== "string" ||
    typeof data.sandbox !== "boolean" ||
    data.currency_code !== cart.currency_code ||
    Math.round(Number(data.amount) * 100) !== Math.round(Number(cart.total) * 100) ||
    !(Number(data.amount) > 0)
  )
    return null
  return {
    id: session.id,
    sandbox: data.sandbox,
    amount: Number(data.amount),
    currency: cart.currency_code.toUpperCase(),
    wallets: data.wallets_enabled === true,
    threeDSecure: data.three_d_secure === true,
    displayName: typeof data.display_name === "string" ? data.display_name : "VETUD Peptides",
    merchantCountry:
      typeof data.merchant_country === "string" && /^[A-Z]{2}$/.test(data.merchant_country)
        ? data.merchant_country
        : "US",
    automaticCapture: data.capture === "automatic",
  }
}

/** BlueSnap's browser library; card numbers go from these fields straight to BlueSnap. */
export function blueSnapSdkUrl(sandbox: boolean) {
  return `https://${sandbox ? "sandpay" : "pay"}.bluesnap.com/web-sdk/5/bluesnap.js`
}
