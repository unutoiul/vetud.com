import type { ExecArgs } from "@medusajs/framework/types"
import switchToChristmasSale from "../scripts/switch-to-christmas-sale"

/** Runs once during deploy: the 30% Christmas sale replaces Black Friday, with no sign-up codes. */
export default async function christmasSale(args: ExecArgs) {
  await switchToChristmasSale(args)
}
