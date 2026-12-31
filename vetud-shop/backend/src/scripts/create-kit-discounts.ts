import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows"
import { KIT_CODE_PREFIX, KIT_TIER_ATTRIBUTE, KIT_TIERS, KIT_VIAL_ATTRIBUTE, KIT_VIAL_VALUE } from "../lib/kit-discount"

/**
 * Creates the "Build your own kit" steps as automatic promotions: KIT-5 (10% off every vial from 5
 * vials) and KIT-10 (20% from 10). Safe to run again: a step that exists is left as it is, so a
 * percentage changed or a step switched off in Admin > Promotions stays that way.
 */
export default async function createKitDiscounts({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const steps = KIT_TIERS.map((tier) => ({ ...tier, code: `${KIT_CODE_PREFIX}${tier.min_vials}` }))
  const { data } = await query.graph({
    entity: "promotion",
    fields: ["code"],
    filters: { code: steps.map((step) => step.code) },
  })
  const existing = new Set((data as { code?: string | null }[]).map((promotion) => promotion.code))
  const missing = steps.filter((step) => !existing.has(step.code))
  if (!missing.length) {
    logger.info("Kit discounts: every step already exists.")
    return
  }

  await createPromotionsWorkflow(container).run({
    input: {
      promotionsData: missing.map((step) => ({
        code: step.code,
        type: "standard" as const,
        status: "active" as const,
        is_automatic: true,
        rules: [{ attribute: KIT_TIER_ATTRIBUTE, operator: "eq" as const, values: [String(step.min_vials)] }],
        application_method: {
          type: "percentage" as const,
          target_type: "items" as const,
          allocation: "across" as const,
          value: step.percent_off,
          target_rules: [{ attribute: KIT_VIAL_ATTRIBUTE, operator: "eq" as const, values: [KIT_VIAL_VALUE] }],
        },
      })),
    },
  })
  logger.info(
    `Kit discounts created: ${missing.map((step) => `${step.code} (${step.percent_off}% off from ${step.min_vials} vials)`).join(", ")}.`,
  )
}
