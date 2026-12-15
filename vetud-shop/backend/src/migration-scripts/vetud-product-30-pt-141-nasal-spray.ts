import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import syncStorewideSales from "../jobs/sync-storewide-sales"
import renameNasalSprayFormat from "../scripts/rename-nasal-spray-format"
import { priceNasalSpraysWorkflow } from "../workflows/price-nasal-sprays"
import { syncCurrencyPrices } from "../workflows/sync-currency-prices"
import { withdrawDualChamberVialsWorkflow } from "../workflows/withdraw-dual-chamber-vials"

/**
 * Runs once during deploy (owner, 2026-12-16: "remove injection and add the spray option, a bit bigger
 * price", then "remove the dual chamber too, because it doesn't really mix with bac water"). PT-141 is
 * then sold as a nasal spray and a vial only:
 *  1. its "Pen kit box" becomes the "Nasal spray", as Selank and Semax did on 2026-11-05: same variant
 *     and SKU (VTD-PT141-BOX-10MG), so carts keep working;
 *  2. the spray's USD price goes from 121 to 131 (NASAL_SPRAY_PRICES);
 *  3. its "Dual-chamber vial" variant is removed (soft delete) and its photos become the spray and the vial.
 * The vial (US$41) stays as it is.
 */
export default async function pt141NasalSpray(args: ExecArgs) {
  const logger = args.container.resolve(ContainerRegistrationKeys.LOGGER)
  // Renames every product in NASAL_SPRAY.handles still on "Pen kit box" (only PT-141 now), then verifies them.
  await renameNasalSprayFormat(args)
  const { result: prices } = await priceNasalSpraysWorkflow(args.container).run({ input: {} })
  logger.info(`NASAL_SPRAY_PRICES ${JSON.stringify(prices)}`)
  const { result: withdrawn } = await withdrawDualChamberVialsWorkflow(args.container).run({ input: {} })
  logger.info(`DUAL_CHAMBER_WITHDRAWN ${JSON.stringify(withdrawn)}`)
  // Other currencies and the Christmas sale price follow from USD. The hourly currency job and the
  // 15-minute sales job would catch up anyway, so a failure here (e.g. no exchange rates) isn't fatal.
  try {
    await syncCurrencyPrices(args.container)
    await syncStorewideSales(args.container)
  } catch (error) {
    logger.warn(
      `PT-141 spray: currency/sale prices will follow on the next scheduled sync (${error instanceof Error ? error.message : String(error)})`,
    )
  }
}
