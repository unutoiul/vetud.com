import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import syncStorewideSales from "../jobs/sync-storewide-sales"
import { bacWaterSetWorkflow } from "../workflows/bac-water-set"
import { syncCurrencyPrices } from "../workflows/sync-currency-prices"

/**
 * Runs once during deploy (owner, 2026-12-16: "there is no dual chamber for bac water, please remove
 * that... also please add a set of bac water of 10 items"). Bacteriostatic water is then sold as:
 *  - a vial (10 ml or 30 ml), as before;
 *  - a set of 10 vials in a clear plastic tray (10 × 10 ml, SKU VTD-H2O-SET-10X10ML): new, 20% less than
 *    ten single 10 ml vials (US$96 with the vial at US$12; see vetud-product-36).
 * The dual-chamber cartridge (VTD-H2O-PEN-3ML) is removed (soft delete). Safe to repeat.
 */
export default async function bacWaterSet(args: ExecArgs) {
  const logger = args.container.resolve(ContainerRegistrationKeys.LOGGER)
  const { result } = await bacWaterSetWorkflow(args.container).run({ input: {} })
  logger.info(`BAC_WATER_SET ${JSON.stringify(result)}`)
  // Other currencies and the Christmas sale price follow from USD. The hourly currency job and the
  // 15-minute sales job would catch up anyway, so a failure here (e.g. no exchange rates) isn't fatal.
  try {
    await syncCurrencyPrices(args.container)
    await syncStorewideSales(args.container)
  } catch (error) {
    logger.warn(
      `BAC water set: currency/sale prices will follow on the next scheduled sync (${error instanceof Error ? error.message : String(error)})`,
    )
  }
}
