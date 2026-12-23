"use client"

import { sdk } from "./medusa/sdk"
import { MAKEPAY_PROVIDER_ID } from "./makepay"
import { AMBOSS_PROVIDER_ID, ambossAvailable, type AmbossConfig } from "./amboss"

export type PaymentMethod = "wise" | "cashapp" | "crypto"
const cache = new Map<string, { expiresAt: number; promise: Promise<PaymentMethod[]> }>()

/**
 * Public availability only; shared by every payment strip without loading gateway scripts. The
 * country (the shop's /<cc>/) decides Cash App: US only.
 */
export function loadPaymentMethods(regionId: string, country: string): Promise<PaymentMethod[]> {
  const key = `${regionId}:${country.toLowerCase()}`
  const cached = cache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.promise
  const promise = Promise.all([
    sdk.store.payment.listPaymentProviders({ region_id: regionId }),
    sdk.client
      .fetch<AmbossConfig>("/store/amboss/config", { method: "GET", cache: "no-store", query: { country } })
      .catch(() => null),
  ])
    .then(([{ payment_providers }, amboss]) => {
      const providers = new Set(payment_providers.map((provider) => provider.id))
      const methods: PaymentMethod[] = []
      // Bank transfer is paid with Wise (owner, 2026-12-23), so the strip shows the Wise logo.
      if (providers.has("pp_system_default")) methods.push("wise")
      // Amboss is shown to shoppers as Cash App only (owner, 2026-12-23): its logo.
      if (providers.has(AMBOSS_PROVIDER_ID) && ambossAvailable(amboss)) methods.push("cashapp")
      if (providers.has(MAKEPAY_PROVIDER_ID)) methods.push("crypto")
      return methods
    })
    .catch((error) => {
      cache.delete(key)
      throw error
    })
  if (cache.size >= 64) cache.delete(cache.keys().next().value!)
  cache.set(key, { expiresAt: Date.now() + 60_000, promise })
  return promise
}
