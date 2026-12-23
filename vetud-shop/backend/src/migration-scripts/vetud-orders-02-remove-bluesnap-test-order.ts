import type { ExecArgs } from "@medusajs/framework/types"
import { removeOrders } from "../scripts/remove-owner-test-orders"

/**
 * Runs once at deploy (owner, 2026-12-23: "delete order #27 too"): deletes order #27, the BlueSnap
 * sandbox test order left authorized, for good. BlueSnap is gone, so it could not be voided.
 */
export default async function removeBlueSnapTestOrder(args: ExecArgs) {
  await removeOrders(args, "BlueSnap test order", (order) => order.display_id === 27)
}
