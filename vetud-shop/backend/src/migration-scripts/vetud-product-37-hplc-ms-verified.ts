import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { relabelProductTestingWorkflow } from "../workflows/relabel-product-testing"

/**
 * Runs once during deploy (owner, 2026-12-18: "mention HPLC + MS verified"): products labelled
 * "Lab tested for purity" now say "HPLC + MS verified", in their testing metadata and description.
 * Safe to repeat; products already relabelled are skipped.
 */
export default async function hplcMsVerified({ container }: ExecArgs) {
  const { result } = await relabelProductTestingWorkflow(container).run({ input: {} })
  container.resolve(ContainerRegistrationKeys.LOGGER).info(`PRODUCT_TESTING_RELABELLED ${JSON.stringify(result)}`)
}
