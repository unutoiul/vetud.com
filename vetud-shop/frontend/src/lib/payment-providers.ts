import { AMBOSS_PROVIDER_ID, ambossAvailable, type AmbossConfig } from "./amboss"

/**
 * Only providers implemented by the current checkout may be offered to shoppers: Wise (the built-in
 * one), MakePay crypto and Cash App (Amboss). PayGate, NMI and BlueSnap were removed for good
 * (owner, 2026-12-23).
 */
const CHECKOUT_PROVIDERS = new Set(["pp_system_default", "pp_makepay_makepay", "pp_amboss_amboss"])

export function isCheckoutPaymentProvider(id: string) {
  return CHECKOUT_PROVIDERS.has(id)
}

/**
 * Whether the checkout really offers a region's payment provider: built for this checkout, and
 * switched on at the backend (Cash App: US deliveries, testers only in sandbox). The checkout and
 * the country delivery pages use this, so a page never lists a method the checkout then hides.
 */
export function isOfferedPaymentProvider(id: string, setup: { amboss?: AmbossConfig | null }) {
  if (!isCheckoutPaymentProvider(id)) return false
  if (id === AMBOSS_PROVIDER_ID) return ambossAvailable(setup.amboss ?? null)
  return true
}
