import type { ExecArgs } from "@medusajs/framework/types"
import { repairFreeShipping } from "../workflows/free-shipping"

/**
 * Runs once during deploy (found on 2026-12-18): the site promised free Standard delivery over a cart
 * total while checkout still charged for it, because the $0 price was missing. The hourly price job
 * repeats the check.
 */
export default async function freeShippingPrices({ container }: ExecArgs) {
  await repairFreeShipping(container)
}
