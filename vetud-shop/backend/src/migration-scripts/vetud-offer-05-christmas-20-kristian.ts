import type { ExecArgs } from "@medusajs/framework/types"
import createKristianCode from "../scripts/create-kristian-code"
import switchToChristmasSale from "../scripts/switch-to-christmas-sale"

/**
 * Runs once during deploy (owner's request, 2026-12-23): the Christmas sale goes from 30% to 20%,
 * and the KRISTIAN code (5% off, on top of the sale) is added for the shop and BeSlimNow.
 */
export default async function christmasTwentyAndKristian(args: ExecArgs) {
  await switchToChristmasSale(args)
  await createKristianCode(args)
}
