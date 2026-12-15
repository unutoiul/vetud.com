import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import syncStorewideSales from "../jobs/sync-storewide-sales"
import { priceNasalSpraysWorkflow } from "../workflows/price-nasal-sprays"
import { syncCurrencyPrices } from "../workflows/sync-currency-prices"

/**
 * Runs once during deploy (owner, 2026-12-16: "make it $66 nasal spray price"): PT-141's nasal spray goes
 * from US$131 to US$66 (NASAL_SPRAY_PRICES). Only that USD price row changes; other currencies and the
 * Christmas sale price follow from it.
 */
export default async function pt141SprayPrice({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const { result } = await priceNasalSpraysWorkflow(container).run({ input: {} })
  logger.info(`NASAL_SPRAY_PRICES ${JSON.stringify(result)}`)
  // The hourly currency job and the 15-minute sales job would catch up anyway, so this isn't fatal.
  try {
    await syncCurrencyPrices(container)
    await syncStorewideSales(container)
  } catch (error) {
    logger.warn(
      `PT-141 spray price: currency/sale prices will follow on the next scheduled sync (${error instanceof Error ? error.message : String(error)})`,
    )
  }
}
