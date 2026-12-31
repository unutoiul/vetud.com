import type { HttpTypes } from "@medusajs/types"
import { isVariantInStock, readProductMeta, sortedVariants, sortProducts, variantPrice, type ArtKind } from "./product"
import { FORMAT_OPTION, selectionOf, variantsWith } from "./product-formats"
import { getProductThumbnail } from "./product-images"

/**
 * "Build your own kit": vials of any peptide and size in one kit, plus lab supplies. The discount
 * is worked out by the backend (vetud-shop/backend/src/lib/kit-discount.ts) for every cart; the
 * helpers here only show the shopper the same sum before the kit is in the cart.
 */

/** From this many vials, this percentage comes off every vial. */
export type KitTier = { min_vials: number; percent_off: number }

/** One size of a product: what gets added to the cart. */
export type KitChoice = {
  variantId: string
  amount: string
  price: number
  /** The regular price; higher than `price` during a sale. */
  regular: number
  inStock: boolean
  max: number
}

export type KitProduct = {
  handle: string
  title: string
  code: string
  accent: string
  artKind: ArtKind
  image: string | null
  categories: string[]
  choices: KitChoice[]
}

/** Vials to a kit: two rows of five. */
export const KIT_SIZE = 10
export const KIT_ROW = 5
export const MAX_PER_ITEM = 99

const VIAL = "Vial"
const SUPPLIES = "lab-supplies"

const inCategory = (product: HttpTypes.StoreProduct, handle: string) =>
  (product.categories ?? []).some((category) => category.handle === handle)

function toChoice(variant: HttpTypes.StoreProductVariant): KitChoice | null {
  const price = variantPrice(variant)
  if (!price) return null
  const limited = variant.manage_inventory && !variant.allow_backorder
  return {
    variantId: variant.id,
    amount: selectionOf(variant).Amount ?? variant.title ?? "",
    price: price.amount,
    regular: price.original,
    inStock: isVariantInStock(variant),
    max: limited ? Math.min(MAX_PER_ITEM, variant.inventory_quantity ?? 0) : MAX_PER_ITEM,
  }
}

function toKitProduct(product: HttpTypes.StoreProduct, variants: HttpTypes.StoreProductVariant[]): KitProduct | null {
  const choices = variants
    .flatMap((variant) => toChoice(variant) ?? [])
    .filter((choice) => choice.inStock)
    .sort((a, b) => a.price - b.price)
  if (!product.handle || !choices.length) return null
  const meta = readProductMeta(product)
  return {
    handle: product.handle,
    title: product.title ?? "",
    code: meta.code,
    accent: meta.accent,
    artKind: meta.artKind,
    image: getProductThumbnail(product.handle, null, VIAL) ?? product.thumbnail ?? null,
    categories: (product.categories ?? []).map((category) => category.handle),
    choices,
  }
}

/** Every peptide sold as a vial, best known first, with the sizes in stock. */
export function kitVials(catalog: HttpTypes.StoreProduct[]) {
  return sortProducts(
    catalog.filter((product) => !inCategory(product, SUPPLIES)),
    "relevance",
  ).flatMap((product) => toKitProduct(product, variantsWith(product, FORMAT_OPTION, VIAL)) ?? [])
}

/** Bacteriostatic water, syringes and other supplies. They don't count towards the discount. */
export function kitSupplies(catalog: HttpTypes.StoreProduct[]) {
  return sortProducts(
    catalog.filter((product) => inCategory(product, SUPPLIES)),
    "relevance",
  ).flatMap((product) => toKitProduct(product, sortedVariants(product)) ?? [])
}

/** Whether a size counts towards the kit discount: research vials only (same rule as the backend). */
export const countsTowardsKit = (handle?: string | null, variantTitle?: string | null) =>
  handle !== "bacteriostatic-water" && /^Vial\b/.test(variantTitle ?? "")

/** The vials already in the cart, which count towards the discount too. */
export function cartVials(items: HttpTypes.StoreCartLineItem[] | null | undefined) {
  return (items ?? []).filter((item) => countsTowardsKit(item.product_handle, item.variant_title))
}

/** The highest discount a kit can reach, or 0 while there is none. */
export const topKitDiscount = (tiers: KitTier[]) => Math.max(0, ...tiers.map((tier) => tier.percent_off))

/** The step this many vials reaches, and the next one up. */
export function kitProgress(vials: number, tiers: KitTier[]) {
  const reached = tiers.filter((tier) => vials >= tier.min_vials)
  const next = tiers.find((tier) => vials < tier.min_vials)
  return { tier: reached[reached.length - 1] ?? null, next: next ? { ...next, missing: next.min_vials - vials } : null }
}

/** "10 mg (5 mg + 5 mg)" as "10 mg", for the small slots of the kit. */
export const shortAmount = (amount: string) => amount.replace(/\s*\(.*\)$/, "")
