import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { SHIPPING, US_SHIPPING } from "../seed/catalog"
import { syncCurrencyPrices } from "../workflows/sync-currency-prices"
import { updateShippingRatesWorkflow } from "../workflows/update-shipping-rates"

/**
 * Runs once during deploy (owner's request, 2026-12-18): delivery goes from $24.95 / $50 to
 * $29.95 / $59.95, and to $39.95 / $69.95 in the US delivery zone, which now has its own prices
 * (lowered on 2027-01-01, vetud-shipping-06; a new database gets the lower ones straight away).
 * Free shipping over a cart total is left as it is. Later changes can be made in
 * Admin > Settings > Locations & Shipping.
 */
export default async function destinationShippingRates({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const groups = [
    { zone: "us", rates: US_SHIPPING },
    { zone: "elsewhere", rates: SHIPPING },
  ] as const
  for (const { zone, rates } of groups) {
    const { result } = await updateShippingRatesWorkflow(container).run({
      input: { currency_code: "usd", zone, rates },
    })
    for (const change of result) logger.info(`Shipping (${zone}): ${change.option} ${change.from} → ${change.to} USD`)
  }
  try {
    await syncCurrencyPrices(container)
  } catch (error) {
    // Don't block the deploy; the hourly job converts the prices once the rates are reachable.
    logger.warn(`Currency prices: not converted during deploy (${(error as Error).message}).`)
  }
}
