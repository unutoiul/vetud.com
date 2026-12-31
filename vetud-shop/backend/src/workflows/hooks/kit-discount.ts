import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { updateCartPromotionsWorkflow } from "@medusajs/medusa/core-flows"
import {
  countKitVials,
  isKitVial,
  KIT_CODE_PREFIX,
  KIT_PROMOTION_FIELDS,
  KIT_TIER_ATTRIBUTE,
  KIT_VIAL_VALUE,
  kitTierFor,
  kitTiersOf,
  type KitCartLine,
  type KitPromotionRow,
} from "../../lib/kit-discount"

async function kitContext(cart: { items?: KitCartLine[] | null }, container: MedusaContainer) {
  const vials = countKitVials(cart.items)
  if (!vials) return {}
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "promotion",
    fields: KIT_PROMOTION_FIELDS,
    filters: { code: { $like: `${KIT_CODE_PREFIX}%` }, is_automatic: true },
  })
  const tier = kitTierFor(vials, kitTiersOf(data as KitPromotionRow[]))
  if (!tier) return {}
  return {
    [KIT_TIER_ATTRIBUTE]: String(tier.min_vials),
    items: (cart.items ?? []).map((item) => ({ ...item, kit_vial: isKitVial(item) ? KIT_VIAL_VALUE : "no" })),
  }
}

/**
 * Tells Medusa's promotions which kit step a cart has reached and which of its lines are vials,
 * every time the cart changes. Only one step ever applies, the highest, so they never add up. The
 * count comes from the cart itself on the server; nothing the browser sends can claim a discount.
 */
updateCartPromotionsWorkflow.hooks.setPromotionContext(async ({ cart }, { container }) => {
  try {
    return new StepResponse(await kitContext(cart as { items?: KitCartLine[] | null }, container))
  } catch (error) {
    // Without the kit facts the cart simply has no kit discount; it must still update.
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .warn(`Couldn't work out the kit discount: ${(error as Error).message}`)
    return new StepResponse({})
  }
})
