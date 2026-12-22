"use client"

import { sdk } from "./medusa/sdk"
import { MAKEPAY_PROVIDER_ID } from "./makepay"
import { PAYGATE_CARD, PAYGATE_CRYPTO, paygateAvailable, type PaygateConfig } from "./paygate"
import { NMI_PROVIDER_ID, nmiAvailable, type NmiConfig } from "./nmi"
import { BLUESNAP_PROVIDER_ID, blueSnapAvailable, type BlueSnapConfig } from "./bluesnap"
import { AMBOSS_PROVIDER_ID, ambossAvailable, type AmbossConfig } from "./amboss"

export type PaymentMethod = "visa" | "mastercard" | "wise" | "cashapp" | "crypto"
const cache = new Map<string, { expiresAt: number; promise: Promise<PaymentMethod[]> }>()

/**
 * Public availability only; shared by every payment strip without loading gateway scripts. The
 * country (the shop's /<cc>/) decides Cash App: US only.
 */
export function loadPaymentMethods(regionId: string, currency: string, country: string): Promise<PaymentMethod[]> {
  const key = `${regionId}:${currency.toLowerCase()}:${country.toLowerCase()}`
  const cached = cache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.promise
  const promise = Promise.all([
    sdk.store.payment.listPaymentProviders({ region_id: regionId }),
    sdk.client.fetch<NmiConfig>("/store/nmi/config", { method: "GET", cache: "no-store" }).catch(() => null),
    sdk.client.fetch<PaygateConfig>("/store/paygate/config", { method: "GET", cache: "no-store" }).catch(() => null),
    sdk.client.fetch<BlueSnapConfig>("/store/bluesnap/config", { method: "GET", cache: "no-store" }).catch(() => null),
    sdk.client
      .fetch<AmbossConfig>("/store/amboss/config", { method: "GET", cache: "no-store", query: { country } })
      .catch(() => null),
  ])
    .then(([{ payment_providers }, nmi, paygate, bluesnap, amboss]) => {
      const providers = new Set(payment_providers.map((provider) => provider.id))
      const methods: PaymentMethod[] = []
      if (
        (providers.has(NMI_PROVIDER_ID) && nmiAvailable(nmi, currency)) ||
        (providers.has(BLUESNAP_PROVIDER_ID) && blueSnapAvailable(bluesnap, currency)) ||
        (providers.has(PAYGATE_CARD) && paygateAvailable(paygate, PAYGATE_CARD))
      )
        methods.push("visa", "mastercard")
      // Bank transfer is paid with Wise (owner, 2026-12-23), so the strip shows the Wise logo.
      if (providers.has("pp_system_default")) methods.push("wise")
      // Amboss invoices are Bitcoin over Lightning, which Cash App pays (owner, 2026-12-23): its logo.
      if (providers.has(AMBOSS_PROVIDER_ID) && ambossAvailable(amboss)) methods.push("cashapp")
      if (
        providers.has(MAKEPAY_PROVIDER_ID) ||
        (providers.has(PAYGATE_CRYPTO) && paygateAvailable(paygate, PAYGATE_CRYPTO))
      )
        methods.push("crypto")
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
