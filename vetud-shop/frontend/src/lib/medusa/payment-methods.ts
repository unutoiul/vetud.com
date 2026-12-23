import { cacheLife, cacheTag } from "next/cache"
import type { AmbossConfig } from "../amboss"
import { isOfferedPaymentProvider } from "../payment-providers"
import { sdk } from "./sdk"

/**
 * The payment providers the checkout offers in a region, in the backend's order: the same filter the
 * checkout applies (isOfferedPaymentProvider), for pages that describe how to pay. `country` decides
 * Cash App (Amboss), which is for US deliveries only.
 */
export async function listOfferedPaymentProviders(regionId: string, country: string): Promise<string[]> {
  "use cache"
  cacheLife("minutes")
  cacheTag("payment-providers")

  const [{ payment_providers }, amboss] = await Promise.all([
    sdk.store.payment.listPaymentProviders({ region_id: regionId }),
    sdk.client.fetch<AmbossConfig>("/store/amboss/config", { method: "GET", query: { country } }).catch(() => null),
  ])
  return payment_providers.map((provider) => provider.id).filter((id) => isOfferedPaymentProvider(id, { amboss }))
}
