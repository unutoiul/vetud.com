import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { getAmbossConfig } from "../lib/amboss-config"
import enableAmboss from "../scripts/enable-amboss"

/**
 * Runs once at deploy (owner, 2026-12-23: "turn on Cash App"): payments-05 ran while Amboss was off,
 * so this adds Amboss (shown as Cash App) to every region now that its live settings are on Railway.
 * Who sees it is still decided per checkout: US deliveries only (AMBOSS_COUNTRIES). A failure is
 * logged, not thrown, so the deploy still starts; add it in Admin > Settings > Regions then.
 */
export default async function turnOnCashApp(args: ExecArgs) {
  const logger = args.container.resolve(ContainerRegistrationKeys.LOGGER)
  if (!getAmbossConfig().enabled) {
    logger.info("Cash App (Amboss) is off; no regions changed.")
    return
  }
  try {
    await enableAmboss(args)
  } catch (error) {
    logger.error(`Cash App (Amboss) was not added to the regions: ${(error as Error).message}`)
  }
}
