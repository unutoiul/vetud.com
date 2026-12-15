import type { UpsertProductDTO } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { catalogDescription, NASAL_SPRAY } from "../seed/dual-chamber-catalog"

type ProductRow = { id: string; handle: string; description?: string | null }

/**
 * Nasal sprays (NASAL_SPRAY.handles) whose description still has the catalog's format sentence, which
 * offers only the dual-chamber pen and the vial: that sentence is swapped for one that names the spray
 * first (catalogDescription). Only that sentence changes; products already done are skipped.
 */
const planNasalSprayDescriptionsStep = createStep(
  "plan-nasal-spray-descriptions",
  async (_input: Record<string, never>, { container }) => {
    const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "product",
      fields: ["id", "handle", "description"],
      filters: { handle: [...NASAL_SPRAY.handles] },
    })
    const products: UpsertProductDTO[] = []
    const changed: string[] = []
    for (const row of data as unknown as ProductRow[]) {
      const description = row.description ?? ""
      const next = catalogDescription(row.handle, description)
      if (next === description) continue
      products.push({ id: row.id, description: next })
      changed.push(row.handle)
    }
    return new StepResponse({ products, changed })
  },
)

export const describeNasalSpraysWorkflow = createWorkflow("describe-nasal-sprays", (input: Record<string, never>) => {
  const plan = planNasalSprayDescriptionsStep(input)
  when("has-nasal-spray-descriptions", plan, (data) => data.products.length > 0).then(() => {
    updateProductsWorkflow.runAsStep({ input: transform(plan, (data) => ({ products: data.products })) })
  })
  return new WorkflowResponse(transform(plan, (data) => data.changed))
})
