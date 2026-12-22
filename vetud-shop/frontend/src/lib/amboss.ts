import type { HttpTypes } from "@medusajs/types"
import { MEDUSA_BACKEND_URL } from "./config"

export const AMBOSS_PROVIDER_ID = "pp_amboss_amboss"
/** From /store/amboss/config (everyone) or /store/carts/:id/amboss-config (this checkout). */
export type AmbossConfig = { enabled: boolean }
export const ambossAvailable = (config: AmbossConfig | null) => config?.enabled === true

/** sessionStorage key: the order's "Pay" link, kept so the confirmation page can offer it again. */
export const AMBOSS_PAY_LINK = (orderId: string) => `vetud_amboss_pay_${orderId}`

/** The backend's "Pay" link for an Amboss order: it opens (or renews) the hosted Bitcoin invoice. */
export function ambossOrderLink(value: unknown, countryCode?: string): string | null {
  if (typeof value !== "string") return null
  try {
    const url = new URL(value)
    if (
      url.origin !== new URL(MEDUSA_BACKEND_URL).origin ||
      url.username ||
      url.password ||
      url.hash ||
      !/^\/amboss\/checkout\/payses_[a-zA-Z0-9]+$/.test(url.pathname) ||
      !/^[a-f0-9]{64}$/.test(url.searchParams.get("token") || "") ||
      [...url.searchParams.keys()].some((key) => key !== "token" && key !== "country") ||
      url.searchParams.getAll("token").length !== 1 ||
      url.searchParams.getAll("country").length > 1 ||
      (url.searchParams.has("country") && !/^[a-z]{2}$/.test(url.searchParams.get("country") || ""))
    )
      return null
    // Where the shopper lands after paying: the order page in their country's shop.
    if (countryCode && /^[a-z]{2}$/.test(countryCode)) url.searchParams.set("country", countryCode)
    return url.href
  } catch {
    return null
  }
}

/** Browser checks aid recovery; the backend verifies the sealed state and the placed order. */
export function readAmbossRedirect(cart: HttpTypes.StoreCart, countryCode: string) {
  const session = cart.payment_collection?.payment_sessions?.find((item) => item.provider_id === AMBOSS_PROVIDER_ID)
  const state = session?.data?.amboss as
    | {
        session_id?: string
        amount?: string
        currency?: string
        redirect_token?: string
        canceled?: boolean
        settled?: boolean
        review?: string
      }
    | undefined
  const failed = "Your payment changed. Choose Cash App · Bitcoin again before placing the order."
  if (
    !session ||
    !state ||
    state.session_id !== session.id ||
    !state.amount ||
    !Number.isFinite(Number(state.amount)) ||
    Number(state.amount) <= 0 ||
    Number(state.amount) !== Number(cart.total) ||
    state.currency?.toLowerCase() !== cart.currency_code.toLowerCase() ||
    state.canceled ||
    state.settled ||
    state.review
  )
    throw new Error(failed)
  const url = new URL(`/amboss/checkout/${encodeURIComponent(session.id)}`, MEDUSA_BACKEND_URL)
  url.searchParams.set("token", state.redirect_token || "")
  const safe = ambossOrderLink(url.href, countryCode)
  if (!safe) throw new Error(failed)
  return { url: safe }
}
