import { cacheLife, cacheTag } from "next/cache"
import type { KitTier } from "@/lib/kit"
import { sdk } from "./sdk"

/**
 * The kit discount steps running now (Admin > Promotions, KIT-5 and KIT-10), smallest first. Empty
 * when they are off or the backend can't say: the page then sells kits without promising a discount.
 */
export async function getKitTiers(): Promise<KitTier[]> {
  "use cache"
  cacheLife("minutes")
  cacheTag("kit-offer")
  try {
    const { tiers } = await sdk.client.fetch<{ tiers: KitTier[] }>("/store/kit-offer")
    return tiers
  } catch {
    return []
  }
}
