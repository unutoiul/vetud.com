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
import { deleteProductVariantsWorkflow, updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { NO_DUAL_CHAMBER_HANDLES } from "../lib/product-format-review"
import { PRODUCT_IMAGE_ORIGIN } from "../lib/product-image-origin"
import { boxFormat, NASAL_SPRAY } from "../seed/dual-chamber-catalog"

type Variant = { id: string; title: string; options?: { value: string; option?: { title: string } | null }[] }
type ProductRow = {
  id: string
  handle: string
  description?: string | null
  thumbnail?: string | null
  metadata?: Record<string, unknown> | null
  variants?: Variant[]
}

/**
 * Where the storefront serves product photos. PRODUCT_IMAGE_ORIGIN's own default is the old
 * www.vetud.com, which is the education site now (its /images/products/ paths answer 404), so the
 * shop's STOREFRONT_URL comes before it.
 */
const imageOrigin = () =>
  (process.env.PRODUCT_IMAGE_ORIGIN || process.env.STOREFRONT_URL || PRODUCT_IMAGE_ORIGIN).replace(/\/$/, "")

/**
 * The catalog's shared format sentence (FORMAT_LINE in seed/dual-chamber-catalog.ts), which offers the
 * dual-chamber pen; once that's gone it names the spray and the vial instead (or the vial alone).
 */
const CARTRIDGE_LINE =
  "Choose a dual-chamber pen, with the powder and bacteriostatic water kept in separate chambers of one cartridge, or a vial of freeze-dried powder."
const SPRAY_LINE = "Choose the nasal spray, a 10 ml bottle in the VETUD box, or a vial of freeze-dried powder."
const VIAL_LINE = "Supplied as a vial of freeze-dried powder."

const formatOf = (variant: Variant) =>
  variant.options?.find((option) => option.option?.title === "Format")?.value ?? variant.title

/**
 * Products in NO_DUAL_CHAMBER_HANDLES (PT-141, owner 2026-12-16) stop selling the dual-chamber vial:
 * its variants are soft-deleted (orders keep their lines), the pen copy leaves the metadata and the
 * description, and the product's own photos become the nasal spray (if it has one) and the vial, so
 * Admin, search and emails no longer show the cartridge. Products already done are skipped.
 */
const planDualChamberWithdrawalStep = createStep(
  "plan-dual-chamber-withdrawal",
  async (_input: Record<string, never>, { container }) => {
    const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "product",
      fields: [
        "id",
        "handle",
        "description",
        "thumbnail",
        "metadata",
        "variants.id",
        "variants.title",
        "variants.options.value",
        "variants.options.option.title",
      ],
      filters: { handle: [...NO_DUAL_CHAMBER_HANDLES] },
    })
    const variants: string[] = []
    const products: UpsertProductDTO[] = []
    const summary: { handle: string; removed: string[] }[] = []
    for (const row of data as unknown as ProductRow[]) {
      const removed = (row.variants ?? []).filter((variant) => /dual[ -]chamber/i.test(formatOf(variant)))
      const spray = (row.variants ?? []).some((variant) => formatOf(variant) === NASAL_SPRAY.title)
      const origin = imageOrigin()
      const urls = [
        ...(spray ? [`${origin}/images/products/${row.handle}-front.webp`] : []),
        `${origin}/images/products/${row.handle}-vial.webp`,
      ]
      const form = boxFormat(row.handle).form
      const metadataDone = row.metadata?.form === form && row.metadata?.contents_pen == null
      const description = (row.description ?? "").replace(CARTRIDGE_LINE, spray ? SPRAY_LINE : VIAL_LINE)
      if (!removed.length && metadataDone && row.thumbnail === urls[0] && description === (row.description ?? ""))
        continue
      variants.push(...removed.map((variant) => variant.id))
      products.push({
        id: row.id,
        ...(description !== (row.description ?? "") ? { description } : {}),
        thumbnail: urls[0],
        images: urls.map((url) => ({ url })),
        metadata: {
          ...(row.metadata ?? {}),
          form,
          contents_pen: null,
          format_line_pen: null,
          dual_chamber_withdrawn: "2026-12-16",
        },
      })
      summary.push({ handle: row.handle, removed: removed.map((variant) => variant.title) })
    }
    return new StepResponse({ variants, products, summary })
  },
)

export const withdrawDualChamberVialsWorkflow = createWorkflow(
  "withdraw-dual-chamber-vials",
  (input: Record<string, never>) => {
    const plan = planDualChamberWithdrawalStep(input)
    when("has-dual-chamber-product-updates", plan, (data) => data.products.length > 0).then(() => {
      updateProductsWorkflow.runAsStep({ input: transform(plan, (data) => ({ products: data.products })) })
    })
    when("has-dual-chamber-variants-to-remove", plan, (data) => data.variants.length > 0).then(() => {
      deleteProductVariantsWorkflow.runAsStep({ input: transform(plan, (data) => ({ ids: data.variants })) })
    })
    return new WorkflowResponse(transform(plan, (data) => data.summary))
  },
)
