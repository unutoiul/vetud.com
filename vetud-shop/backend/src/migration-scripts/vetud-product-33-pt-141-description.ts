import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { withdrawDualChamberVialsWorkflow } from "../workflows/withdraw-dual-chamber-vials"

/**
 * Runs once during deploy (2026-12-16): PT-141's description still offered the dual-chamber pen after
 * migration 30 removed it; the withdrawal workflow now rewrites that sentence to the nasal spray and
 * the vial. Safe to repeat; products already done are skipped.
 */
export default async function pt141Description({ container }: ExecArgs) {
  const { result } = await withdrawDualChamberVialsWorkflow(container).run({ input: {} })
  container.resolve(ContainerRegistrationKeys.LOGGER).info(`DUAL_CHAMBER_WITHDRAWN ${JSON.stringify(result)}`)
}
