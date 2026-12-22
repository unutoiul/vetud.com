import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { getAmbossConfig } from "../lib/amboss-config"
import enableAmboss from "../scripts/enable-amboss"

/**
 * Runs once at deploy: offers Amboss (Cash App or Bitcoin) in every region. Where Amboss is off at
 * that moment it does nothing; turn it on later with `npx medusa exec ./src/scripts/enable-amboss.ts`
 * or in Admin > Settings > Regions. Who may pay with it is still AMBOSS_TEST_EMAILS while that's set.
 */
export default async function enableAmbossOnDeploy(args: ExecArgs) {
  if (!getAmbossConfig().enabled) {
    args.container.resolve(ContainerRegistrationKeys.LOGGER).info("Amboss is off; no regions changed.")
    return
  }
  await enableAmboss(args)
}
