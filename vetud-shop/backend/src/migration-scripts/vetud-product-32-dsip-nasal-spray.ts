import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import syncStorewideSales from "../jobs/sync-storewide-sales"
import renameNasalSprayFormat from "../scripts/rename-nasal-spray-format"
import { priceNasalSpraysWorkflow } from "../workflows/price-nasal-sprays"
import { syncCurrencyPrices } from "../workflows/sync-currency-prices"

/**
 * Runs once during deploy (owner, 2026-12-16: "remove the pen and add only the spray, a bit higher price",
 * then "be consistent on how we sell the sprays with Semax"). DSIP is then sold like Semax:
 *  1. its "Pen kit box" (5 mg and 10 mg) becomes the "Nasal spray": same variants and SKUs
 *     (VTD-DSIP-BOX-5MG, VTD-DSIP-BOX-10MG), so carts keep working, and the box contents become
 *     "VETUD box with one 10 ml nasal spray bottle";
 *  2. the spray gets its own USD prices (NASAL_SPRAY_PRICES).
 * The dual-chamber vial and the vial stay as they are.
 */
export default async function dsipNasalSpray(args: ExecArgs) {
  const logger = args.container.resolve(ContainerRegistrationKeys.LOGGER)
  // Renames every product in NASAL_SPRAY.handles still on "Pen kit box" (only DSIP now), then verifies them.
  await renameNasalSprayFormat(args)
  const { result } = await priceNasalSpraysWorkflow(args.container).run({ input: {} })
  logger.info(`NASAL_SPRAY_PRICES ${JSON.stringify(result)}`)
  // Other currencies and the Christmas sale price follow from USD. The hourly currency job and the
  // 15-minute sales job would catch up anyway, so a failure here (e.g. no exchange rates) isn't fatal.
  try {
    await syncCurrencyPrices(args.container)
    await syncStorewideSales(args.container)
  } catch (error) {
    logger.warn(
      `DSIP spray: currency/sale prices will follow on the next scheduled sync (${error instanceof Error ? error.message : String(error)})`,
    )
  }
}
