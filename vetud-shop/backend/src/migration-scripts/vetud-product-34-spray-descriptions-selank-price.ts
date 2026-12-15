import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import syncStorewideSales from "../jobs/sync-storewide-sales"
import { describeNasalSpraysWorkflow } from "../workflows/describe-nasal-sprays"
import { priceNasalSpraysWorkflow } from "../workflows/price-nasal-sprays"
import { syncCurrencyPrices } from "../workflows/sync-currency-prices"

/**
 * Runs once during deploy (owner, 2026-12-16: "fix both"):
 *  1. Selank's 5 mg nasal spray goes from US$26 to US$53, Semax's price (NASAL_SPRAY_PRICES);
 *  2. the descriptions of the nasal sprays (Selank, Semax, DSIP, and PT-141 if migration 33 hasn't
 *     already done it) name the spray in their format sentence (catalogDescription).
 * Safe to repeat: prices already set and descriptions already rewritten are left alone.
 */
export default async function sprayDescriptionsSelankPrice(args: ExecArgs) {
  const logger = args.container.resolve(ContainerRegistrationKeys.LOGGER)
  const { result: prices } = await priceNasalSpraysWorkflow(args.container).run({ input: {} })
  logger.info(`NASAL_SPRAY_PRICES ${JSON.stringify(prices)}`)
  const { result: described } = await describeNasalSpraysWorkflow(args.container).run({ input: {} })
  logger.info(`NASAL_SPRAY_DESCRIPTIONS ${JSON.stringify(described)}`)
  // Other currencies and the Christmas sale price follow from USD. The hourly currency job and the
  // 15-minute sales job would catch up anyway, so a failure here (e.g. no exchange rates) isn't fatal.
  try {
    await syncCurrencyPrices(args.container)
    await syncStorewideSales(args.container)
  } catch (error) {
    logger.warn(
      `Spray prices: currency/sale prices will follow on the next scheduled sync (${error instanceof Error ? error.message : String(error)})`,
    )
  }
}
