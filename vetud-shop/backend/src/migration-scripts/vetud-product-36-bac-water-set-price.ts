import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import syncStorewideSales from "../jobs/sync-storewide-sales"
import { bacWaterSetWorkflow } from "../workflows/bac-water-set"
import { syncCurrencyPrices } from "../workflows/sync-currency-prices"

/**
 * Runs once during deploy (owner, 2026-12-16: "of course a set will be 20% discounted"). The set of 10
 * bacteriostatic water vials costs 20% less than ten single 10 ml vials: US$96 with the vial at US$12.
 * Where vetud-product-35 already made the set at US$99, this re-prices it and adds the metadata the
 * storefront uses to show the saving; where 35 runs in the same deploy, this finds nothing to do.
 */
export default async function bacWaterSetPrice(args: ExecArgs) {
  const logger = args.container.resolve(ContainerRegistrationKeys.LOGGER)
  const { result } = await bacWaterSetWorkflow(args.container).run({ input: {} })
  logger.info(`BAC_WATER_SET_PRICE ${JSON.stringify(result)}`)
  // Other currencies and the Christmas sale price follow from USD; the scheduled jobs catch up otherwise.
  try {
    await syncCurrencyPrices(args.container)
    await syncStorewideSales(args.container)
  } catch (error) {
    logger.warn(
      `BAC water set price: currency/sale prices will follow on the next scheduled sync (${error instanceof Error ? error.message : String(error)})`,
    )
  }
}
