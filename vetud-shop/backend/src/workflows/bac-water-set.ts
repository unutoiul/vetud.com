import type { CreateProductVariantWorkflowInputDTO, UpsertProductDTO } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import {
  createProductVariantsWorkflow,
  deleteProductVariantsWorkflow,
  updateProductOptionValuesOnProductStep,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { PRODUCT_IMAGE_ORIGIN } from "../lib/product-image-origin"
import { usdPrice } from "./import-dual-chamber-catalog"

/**
 * Bacteriostatic water is sold as a vial and a set of 10 vials (owner, 2026-12-16: "there is no dual
 * chamber for bac water, please remove that... also please add a set of bac water of 10 items").
 * The set is ten 10 ml vials in a clear plastic tray with a clear lid (owner's example photo, same day). Its price is the USD price here; other currencies and the sale follow from it.
 * The storefront names the format in product-formats.ts (FORMAT_INFO) and shows its photo,
 * public/images/products/bacteriostatic-water-set.webp.
 */
export const BAC_WATER_SET = {
  handle: "bacteriostatic-water",
  format: "Set of 10 vials",
  amount: "10 × 10 ml",
  sku: "VTD-H2O-SET-10X10ML",
  usd: 99,
  contents:
    "10 sealed multi-use glass vials of bacteriostatic water, 10 ml each, in a clear plastic tray with a clear lid",
  revision: "bac-water-set-2026-12-16-v2",
} as const

/** The description's format sentence, before and after (the cartridge for the pen is no longer sold). */
const CARTRIDGE_SENTENCE = "Choose a dual-chamber cartridge of water for the VETUD pen, or a multi-use vial."
const SET_SENTENCE = "Choose a single multi-use vial or a set of ten 10 ml vials."

type Variant = {
  id: string
  title: string
  sku?: string | null
  options?: { value: string; option?: { title: string } | null }[]
}
type ProductRow = {
  id: string
  description?: string | null
  thumbnail?: string | null
  metadata?: Record<string, unknown> | null
  options?: { id: string; title: string; values?: { value: string }[] }[]
  variants?: Variant[]
}
type OptionChange = { product_id: string; product_option_id: string; add: { value: string }[] }
type Plan = {
  options: OptionChange[]
  variants: CreateProductVariantWorkflowInputDTO[]
  products: UpsertProductDTO[]
  removed: string[]
  summary: { changed: boolean; removed?: string[]; added?: string[] }
}

/** Where the storefront serves product photos (the shop's STOREFRONT_URL; www.vetud.com is the education site). */
const imageOrigin = () =>
  (process.env.PRODUCT_IMAGE_ORIGIN || process.env.STOREFRONT_URL || PRODUCT_IMAGE_ORIGIN).replace(/\/$/, "")

const formatOf = (variant: Variant) =>
  variant.options?.find((option) => option.option?.title === "Format")?.value ?? variant.title

/**
 * Works out every change first: the dual-chamber cartridge to remove (soft delete, so orders keep their
 * lines), the set's option values and variant, and the product's photos, description and metadata.
 * Nothing is planned once the product is done, so the workflow can be repeated.
 */
const planBacWaterSetStep = createStep(
  "plan-bac-water-set",
  async (_input: Record<string, never>, { container }): Promise<StepResponse<Plan>> => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "product",
      fields: [
        "id",
        "description",
        "thumbnail",
        "metadata",
        "options.id",
        "options.title",
        "options.values.value",
        "variants.id",
        "variants.title",
        "variants.sku",
        "variants.options.value",
        "variants.options.option.title",
      ],
      filters: { handle: BAC_WATER_SET.handle },
    })
    const row = (data as unknown as ProductRow[])[0]
    if (!row) throw new MedusaError(MedusaError.Types.NOT_FOUND, `No product ${BAC_WATER_SET.handle}`)

    const removed = (row.variants ?? []).filter((variant) => /dual[ -]chamber/i.test(formatOf(variant)))
    const hasSet = (row.variants ?? []).some((variant) => variant.sku === BAC_WATER_SET.sku)
    const done = row.metadata?.bac_water_set_revision === BAC_WATER_SET.revision
    if (!removed.length && hasSet && done)
      return new StepResponse<Plan>({
        options: [],
        variants: [],
        products: [],
        removed: [],
        summary: { changed: false },
      })

    if (!hasSet) {
      const { data: clashes } = await query.graph({
        entity: "product_variant",
        fields: ["id"],
        filters: { sku: BAC_WATER_SET.sku },
      })
      if (clashes.length)
        throw new MedusaError(MedusaError.Types.INVALID_DATA, `SKU ${BAC_WATER_SET.sku} already exists.`)
    }

    // The set needs its Format and Amount values on the product before a variant can use them.
    const options: OptionChange[] = []
    for (const [title, value] of [
      ["Format", BAC_WATER_SET.format],
      ["Amount", BAC_WATER_SET.amount],
    ] as const) {
      const option = row.options?.find((item) => item.title === title)
      if (!option) throw new MedusaError(MedusaError.Types.NOT_FOUND, `${BAC_WATER_SET.handle} has no ${title} option`)
      if (!(option.values ?? []).some((item) => item.value === value))
        options.push({ product_id: row.id, product_option_id: option.id, add: [{ value }] })
    }

    const variants: CreateProductVariantWorkflowInputDTO[] = hasSet
      ? []
      : [
          {
            product_id: row.id,
            title: `${BAC_WATER_SET.format} · ${BAC_WATER_SET.amount}`,
            sku: BAC_WATER_SET.sku,
            manage_inventory: false,
            allow_backorder: false,
            options: { Format: BAC_WATER_SET.format, Amount: BAC_WATER_SET.amount },
            prices: usdPrice(BAC_WATER_SET.usd),
            metadata: { format: "set" },
          },
        ]

    const origin = imageOrigin()
    const urls = [
      `${origin}/images/products/bacteriostatic-water-vial.webp`,
      `${origin}/images/products/bacteriostatic-water-set.webp`,
    ]
    const products: UpsertProductDTO[] = [
      {
        id: row.id,
        description: (row.description ?? "").replace(CARTRIDGE_SENTENCE, SET_SENTENCE),
        thumbnail: urls[0],
        images: urls.map((url) => ({ url })),
        metadata: {
          ...(row.metadata ?? {}),
          form: "Vial or set of 10 vials",
          allowed_formats: ["Vial", BAC_WATER_SET.format],
          contents_pen: null,
          format_line_pen: null,
          contents_set: BAC_WATER_SET.contents,
          dual_chamber_withdrawn: "2026-12-16",
          bac_water_set_revision: BAC_WATER_SET.revision,
        },
      },
    ]
    return new StepResponse<Plan>({
      options,
      variants,
      products,
      removed: removed.map((variant) => variant.id),
      summary: { changed: true, removed: removed.map((variant) => variant.title), added: variants.map((v) => v.title) },
    })
  },
)

export const bacWaterSetWorkflow = createWorkflow("bac-water-set", (input: Record<string, never>) => {
  const plan = planBacWaterSetStep(input)
  when("has-bac-water-option-values", plan, (data) => data.options.length > 0).then(() => {
    updateProductOptionValuesOnProductStep(transform(plan, (data) => data.options))
  })
  when("has-bac-water-set-variant", plan, (data) => data.variants.length > 0).then(() => {
    createProductVariantsWorkflow.runAsStep({ input: transform(plan, (data) => ({ product_variants: data.variants })) })
  })
  when("has-bac-water-product-update", plan, (data) => data.products.length > 0).then(() => {
    updateProductsWorkflow.runAsStep({ input: transform(plan, (data) => ({ products: data.products })) })
  })
  when("has-bac-water-cartridge", plan, (data) => data.removed.length > 0).then(() => {
    deleteProductVariantsWorkflow.runAsStep({ input: transform(plan, (data) => ({ ids: data.removed })) })
  })
  return new WorkflowResponse(transform(plan, (data) => data.summary))
})
