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
import { PRODUCT_TESTING_LABEL } from "../seed/product-care"

/** The label every tested product carried before the owner named the methods (2026-12-18). */
export const PREVIOUS_TESTING_LABEL = "Lab tested for purity"

type ProductRow = { id: string; handle: string; description?: string | null; metadata?: Record<string, unknown> | null }

/**
 * Products labelled PREVIOUS_TESTING_LABEL, in the `testing` metadata (the product page's "Purity
 * testing" row and chip) or in the description's "Lab tested for purity." sentence, get
 * PRODUCT_TESTING_LABEL instead. Nothing else changes; products already done are skipped.
 */
const planProductTestingLabelStep = createStep(
  "plan-product-testing-label",
  async (_input: Record<string, never>, { container }) => {
    const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "product",
      fields: ["id", "handle", "description", "metadata"],
    })
    const products: UpsertProductDTO[] = []
    const changed: string[] = []
    for (const row of data as unknown as ProductRow[]) {
      const description = row.description ?? ""
      const nextDescription = description.split(`${PREVIOUS_TESTING_LABEL}.`).join(`${PRODUCT_TESTING_LABEL}.`)
      const relabel = row.metadata?.testing === PREVIOUS_TESTING_LABEL
      if (!relabel && nextDescription === description) continue
      products.push({
        id: row.id,
        ...(nextDescription !== description ? { description: nextDescription } : {}),
        ...(relabel ? { metadata: { ...row.metadata, testing: PRODUCT_TESTING_LABEL } } : {}),
      })
      changed.push(row.handle)
    }
    return new StepResponse({ products, changed })
  },
)

export const relabelProductTestingWorkflow = createWorkflow(
  "relabel-product-testing",
  (input: Record<string, never>) => {
    const plan = planProductTestingLabelStep(input)
    when("has-product-testing-labels", plan, (data) => data.products.length > 0).then(() => {
      updateProductsWorkflow.runAsStep({ input: transform(plan, (data) => ({ products: data.products })) })
    })
    return new WorkflowResponse(transform(plan, (data) => data.changed))
  },
)
