import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { getBlueSnapSettings } from "../lib/bluesnap-config"
import enableBlueSnap from "../scripts/enable-bluesnap"

/**
 * Runs once at deploy: offers BlueSnap card payment in the regions of BLUESNAP_CURRENCIES. Where
 * BlueSnap is off at that moment it does nothing; turn it on later with
 * `npx medusa exec ./src/scripts/enable-bluesnap.ts` or in Admin > Settings > Regions.
 */
export default async function enableBlueSnapOnDeploy(args: ExecArgs) {
  if (!getBlueSnapSettings()) {
    args.container.resolve(ContainerRegistrationKeys.LOGGER).info("BlueSnap is off; no regions changed.")
    return
  }
  await enableBlueSnap(args)
}
