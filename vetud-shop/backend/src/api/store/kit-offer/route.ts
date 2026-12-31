import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { KIT_CODE_PREFIX, KIT_PROMOTION_FIELDS, kitTiersOf, type KitPromotionRow } from "../../../lib/kit-discount"

/**
 * The kit discount steps running right now, for the storefront's "Build your own kit" page. They
 * come from the promotions the cart uses, so the page never promises something the cart won't do.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "promotion",
    fields: KIT_PROMOTION_FIELDS,
    filters: { code: { $like: `${KIT_CODE_PREFIX}%` }, is_automatic: true },
  })
  res.setHeader("Cache-Control", "public, max-age=60")
  res.json({ tiers: kitTiersOf(data as KitPromotionRow[]) })
}
