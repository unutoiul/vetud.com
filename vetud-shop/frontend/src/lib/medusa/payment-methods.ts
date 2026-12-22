import { cacheLife, cacheTag } from "next/cache"
import type { AmbossConfig } from "../amboss"
import type { BlueSnapConfig } from "../bluesnap"
import type { NmiConfig } from "../nmi"
import type { PaygateConfig } from "../paygate"
import { isOfferedPaymentProvider } from "../payment-providers"
import { sdk } from "./sdk"

/**
 * The payment providers the checkout offers in a region, in the backend's order: the same filter the
 * checkout applies (isOfferedPaymentProvider), for pages that describe how to pay. `country` decides
 * Cash App · Bitcoin (Amboss), which is for US deliveries only.
 */
export async function listOfferedPaymentProviders(
  regionId: string,
  currency: string,
  country: string,
): Promise<string[]> {
  "use cache"
  cacheLife("minutes")
  cacheTag("payment-providers")

  const [{ payment_providers }, nmi, paygate, bluesnap, amboss] = await Promise.all([
    sdk.store.payment.listPaymentProviders({ region_id: regionId }),
    sdk.client.fetch<NmiConfig>("/store/nmi/config", { method: "GET" }).catch(() => null),
    sdk.client.fetch<PaygateConfig>("/store/paygate/config", { method: "GET" }).catch(() => null),
    sdk.client.fetch<BlueSnapConfig>("/store/bluesnap/config", { method: "GET" }).catch(() => null),
    sdk.client.fetch<AmbossConfig>("/store/amboss/config", { method: "GET", query: { country } }).catch(() => null),
  ])
  return payment_providers
    .map((provider) => provider.id)
    .filter((id) => isOfferedPaymentProvider(id, { nmi, paygate, bluesnap, amboss, currency }))
}
