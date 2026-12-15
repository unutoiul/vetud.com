import type {
  CreatePricesDTO,
  CreateProductVariantWorkflowInputDTO,
  UpdateProductVariantWorkflowInputDTO,
  UpsertProductDTO,
} from "@medusajs/framework/types"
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
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import { BASE_CURRENCY } from "../lib/currencies"
import { PRODUCT_IMAGE_ORIGIN } from "../lib/product-image-origin"
import { usdPrice } from "./import-dual-chamber-catalog"

/**
 * Bacteriostatic water is sold as a vial and a set of 10 vials (owner, 2026-12-16: "there is no dual
 * chamber for bac water, please remove that... also please add a set of bac water of 10 items").
 * The set is ten 10 ml vials in a clear plastic tray with a clear lid (owner's example photo, same day).
 * A set costs 20% less than its vials bought one by one (owner, same day: "of course a set will be 20%
 * discounted"): with the 10 ml vial at US$12, the set is US$96. Other currencies and the sale follow from
 * the USD price. The set variant's metadata (set_of, set_item_sku, set_discount_percent) lets the
 * storefront show the saving. The storefront names the format in product-formats.ts (FORMAT_INFO) and
 * shows its photo, public/images/products/bacteriostatic-water-set.webp.
 */
export const BAC_WATER_SET = {
  handle: "bacteriostatic-water",
  format: "Set of 10 vials",
  amount: "10 × 10 ml",
  sku: "VTD-H2O-SET-10X10ML",
  /** The set holds this many of the single vial below. */
  count: 10,
  itemSku: "VTD-H2O-VIAL-10ML",
  discountPercent: 20,
  contents:
    "10 sealed multi-use glass vials of bacteriostatic water, 10 ml each, in a clear plastic tray with a clear lid",
  revision: "bac-water-set-2026-12-16-v3",
} as const

/** The set's USD price: `count` single vials less the set discount, to the cent (10 × $12 − 20% = $96). */
export const bacWaterSetUsd = (single: number) =>
  Math.round(single * BAC_WATER_SET.count * (100 - BAC_WATER_SET.discountPercent)) / 100

/** What the storefront reads to show "−20%" and the saving against buying the vials one by one. */
const SET_METADATA = {
  format: "set",
  set_of: BAC_WATER_SET.count,
  set_item_sku: BAC_WATER_SET.itemSku,
  set_discount_percent: BAC_WATER_SET.discountPercent,
}

type PriceRow = {
  id: string
  currency_code: string
  amount: number
  price_list_id?: string | null
  min_quantity?: number | null
  max_quantity?: number | null
  rules_count?: number
  price_rules?: { attribute: string; value: string; operator?: string | null }[]
}

/** The everyday price: no price list (sales), no rules and no quantity tiers. */
const isBasePrice = (price: PriceRow) =>
  !price.price_list_id &&
  !price.rules_count &&
  !price.price_rules?.length &&
  price.min_quantity == null &&
  price.max_quantity == null

const baseUsd = (variant: Variant) =>
  (variant.price_set?.prices ?? []).filter((price) => isBasePrice(price) && price.currency_code === BASE_CURRENCY)

/** The description's format sentence, before and after (the cartridge for the pen is no longer sold). */
const CARTRIDGE_SENTENCE = "Choose a dual-chamber cartridge of water for the VETUD pen, or a multi-use vial."
const SET_SENTENCE = "Choose a single multi-use vial or a set of ten 10 ml vials."

type Variant = {
  id: string
  title: string
  sku?: string | null
  metadata?: Record<string, unknown> | null
  options?: { value: string; option?: { title: string } | null }[]
  price_set?: { prices?: PriceRow[] } | null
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
  /** The existing set's price and metadata, when an earlier run created it at another price. */
  updates: UpdateProductVariantWorkflowInputDTO[]
  products: UpsertProductDTO[]
  removed: string[]
  summary: { changed: boolean; removed?: string[]; added?: string[]; setUsd?: number }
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
        "variants.metadata",
        "variants.options.value",
        "variants.options.option.title",
        "variants.price_set.prices.*",
        "variants.price_set.prices.price_rules.*",
      ],
      filters: { handle: BAC_WATER_SET.handle },
    })
    const row = (data as unknown as ProductRow[])[0]
    if (!row) throw new MedusaError(MedusaError.Types.NOT_FOUND, `No product ${BAC_WATER_SET.handle}`)

    const removed = (row.variants ?? []).filter((variant) => /dual[ -]chamber/i.test(formatOf(variant)))
    const set = (row.variants ?? []).find((variant) => variant.sku === BAC_WATER_SET.sku)
    const hasSet = !!set
    const done = row.metadata?.bac_water_set_revision === BAC_WATER_SET.revision
    if (!removed.length && hasSet && done)
      return new StepResponse<Plan>({
        options: [],
        variants: [],
        updates: [],
        products: [],
        removed: [],
        summary: { changed: false },
      })

    // The set's price follows from the single 10 ml vial's everyday USD price.
    const item = (row.variants ?? []).find((variant) => variant.sku === BAC_WATER_SET.itemSku)
    const itemUsd = item ? baseUsd(item) : []
    if (itemUsd.length !== 1 || !(Number(itemUsd[0].amount) > 0))
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `${BAC_WATER_SET.itemSku} needs one positive everyday USD price to price the set.`,
      )
    const setUsd = bacWaterSetUsd(Number(itemUsd[0].amount))

    // A set made by an earlier run (US$99, before the 20% rule) gets the new USD price and its metadata.
    const updates: UpdateProductVariantWorkflowInputDTO[] = []
    if (set) {
      const setPrices = set.price_set?.prices ?? []
      const usd = baseUsd(set)
      const prices: CreatePricesDTO[] = setPrices
        .filter((price) => !price.price_list_id)
        .map((price) => ({
          id: price.id,
          currency_code: price.currency_code,
          amount: usd[0] && price.id === usd[0].id ? setUsd : price.amount,
          min_quantity: price.min_quantity,
          max_quantity: price.max_quantity,
          ...(price.price_rules?.length
            ? { rules: Object.fromEntries(price.price_rules.map((rule) => [rule.attribute, rule.value])) }
            : {}),
        }))
      if (!usd.length) prices.push(...usdPrice(setUsd))
      updates.push({ id: set.id, prices, metadata: { ...(set.metadata ?? {}), ...SET_METADATA } })
    }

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
            prices: usdPrice(setUsd),
            metadata: SET_METADATA,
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
      updates,
      products,
      removed: removed.map((variant) => variant.id),
      summary: {
        changed: true,
        removed: removed.map((variant) => variant.title),
        added: variants.map((v) => v.title),
        setUsd,
      },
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
  when("has-bac-water-set-price", plan, (data) => data.updates.length > 0).then(() => {
    updateProductVariantsWorkflow.runAsStep({ input: transform(plan, (data) => ({ product_variants: data.updates })) })
  })
  when("has-bac-water-product-update", plan, (data) => data.products.length > 0).then(() => {
    updateProductsWorkflow.runAsStep({ input: transform(plan, (data) => ({ products: data.products })) })
  })
  when("has-bac-water-cartridge", plan, (data) => data.removed.length > 0).then(() => {
    deleteProductVariantsWorkflow.runAsStep({ input: transform(plan, (data) => ({ ids: data.removed })) })
  })
  return new WorkflowResponse(transform(plan, (data) => data.summary))
})
