import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import syncStorewideSales from "../jobs/sync-storewide-sales"
import { priceBeslimnowPensWorkflow } from "../workflows/price-beslimnow-pens"
import { syncCurrencyPrices } from "../workflows/sync-currency-prices"

/**
 * Runs once during deploy (owner, 2026-12-23: "raise vetud to be slim now prices and make it live"): the
 * 20 and 40 mg Pen kit boxes of Tirzepatide and Retatrutide get BeSlimNow's regular prices in USD, EUR
 * and GBP (BESLIMNOW_PEN_PRICES). The Christmas sale prices follow from them. Other formats keep theirs.
 */
export default async function beslimnowPenPrices({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const { result } = await priceBeslimnowPensWorkflow(container).run({ input: {} })
  logger.info(`BESLIMNOW_PEN_PRICES ${JSON.stringify(result)}`)
  // The hourly currency job and the 15-minute sales job would catch up anyway, so this isn't fatal.
  try {
    await syncCurrencyPrices(container)
    await syncStorewideSales(container)
  } catch (error) {
    logger.warn(
      `BeSlimNow pen prices: currency/sale prices will follow on the next scheduled sync (${error instanceof Error ? error.message : String(error)})`,
    )
  }
}
