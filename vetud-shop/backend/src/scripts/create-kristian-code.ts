import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createPromotionsWorkflow, updatePromotionsWorkflow } from "@medusajs/medusa/core-flows"

/**
 * The KRISTIAN code (owner's request, 2026-12-23): 5% off the order, on top of the store-wide sale,
 * for anyone who types it. It works in the shop's cart and on BeSlimNow (lib/promo-codes.ts). No end
 * date: end it, or change the percentage, in Admin > Promotions.
 */
export const KRISTIAN_CODE = { code: "KRISTIAN", percent_off: 5 }

/** Creates the code, or switches it back on if it exists but is off. Safe to run again. */
export default async function createKristianCode({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { code, percent_off } = KRISTIAN_CODE

  const { data } = await query.graph({ entity: "promotion", fields: ["id", "status"], filters: { code } })
  const existing = (data as { id: string; status?: string | null }[])[0]
  if (existing) {
    if (existing.status !== "active") {
      await updatePromotionsWorkflow(container).run({
        input: { promotionsData: [{ id: existing.id, status: "active" as const }] },
      })
      logger.info(`Promo codes: ${code} switched back on.`)
    } else {
      logger.info(`Promo codes: ${code} already exists.`)
    }
    return
  }

  await createPromotionsWorkflow(container).run({
    input: {
      promotionsData: [
        {
          code,
          type: "standard",
          status: "active",
          is_automatic: false,
          application_method: {
            type: "percentage",
            target_type: "order",
            allocation: "across",
            value: percent_off,
          },
        },
      ],
    },
  })
  logger.info(`Promo codes: ${code} (${percent_off}% off the order) created.`)
}
