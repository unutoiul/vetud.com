import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { US_SHIPPING } from "../seed/catalog"
import { syncCurrencyPrices } from "../workflows/sync-currency-prices"
import { updateShippingRatesWorkflow } from "../workflows/update-shipping-rates"

/**
 * Runs once during deploy (owner's request, 2027-01-01): US delivery costs about 30% less, from
 * $39.95 / $69.95 to $27.95 / $48.95. Canada and Australia are in the same delivery zone, so they
 * change too. Other countries and free shipping over a cart total stay as they are. Later changes
 * can be made in Admin > Settings > Locations & Shipping.
 */
export default async function lowerUsShippingRates({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const { result } = await updateShippingRatesWorkflow(container).run({
    input: { currency_code: "usd", zone: "us", rates: US_SHIPPING },
  })
  for (const change of result) logger.info(`Shipping (us): ${change.option} ${change.from} → ${change.to} USD`)
  try {
    await syncCurrencyPrices(container)
  } catch (error) {
    // Don't block the deploy; the hourly job converts the prices once the rates are reachable.
    logger.warn(`Currency prices: not converted during deploy (${(error as Error).message}).`)
  }
}
