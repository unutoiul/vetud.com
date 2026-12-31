import type { ExecArgs } from "@medusajs/framework/types"
import createKitDiscounts from "../scripts/create-kit-discounts"

/** Runs once during deploy: adds the "Build your own kit" discount steps (KIT-5 and KIT-10). */
export default async function kitDiscounts(args: ExecArgs) {
  await createKitDiscounts(args)
}
