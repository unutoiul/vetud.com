import type { HttpTypes } from "@medusajs/types"

/** Recognize packaging labels for product-specific exclusions. */
export function isUnsupportedInjectionFormat(format: string) {
  return /dual[ -]chamber|pen kit|injection pen/i.test(format)
}

/** Optional lab accessories are separate from any claim about injection suitability. */
export function preparationAddOnsAllowed(product: Pick<HttpTypes.StoreProduct, "metadata">, selectedFormat?: string) {
  return (
    product.metadata?.preparation_addons_allowed === true &&
    product.metadata?.preparation_addons_scope === "optional-laboratory-vial" &&
    (selectedFormat === undefined || selectedFormat === "Vial")
  )
}

/**
 * Products no longer sold in the pen kit box or the dual-chamber vial, hidden here too so a stale
 * (cached) catalog response never offers them: Decapeptide-12 (vial only), PT-141 (owner,
 * 2026-12-16: nasal spray and vial only; the dual-chamber "doesn't really mix with bac water") and
 * bacteriostatic water (owner, 2026-12-16: a vial or a set of 10 vials, no cartridge).
 */
const VIAL_OR_SPRAY_ONLY = new Set(["decapeptide-12", "pt-141", "bacteriostatic-water"])

/**
 * Sold as a nasal spray in place of the pen kit box, so a "Pen kit box" still in the catalog (a stale
 * response, or before the backend has renamed it) is never offered: Selank and Semax (2026-11-05),
 * PT-141 and DSIP (owner, 2026-12-16: "be consistent on how we sell the sprays with Semax").
 */
const SPRAY_INSTEAD_OF_PEN_KIT = new Set(["selank", "semax", "pt-141", "dsip"])

/** Whether a product's format (option value or variant title) is withdrawn for that product. */
export function isWithdrawnFormat(handle: string | null | undefined, format: string) {
  if (!handle) return false
  if (VIAL_OR_SPRAY_ONLY.has(handle)) return isUnsupportedInjectionFormat(format)
  return SPRAY_INSTEAD_OF_PEN_KIT.has(handle) && /pen kit/i.test(format)
}

/** Apply the product-specific exclusions above, including stale responses. */
export function reviewedProductFormats(product: HttpTypes.StoreProduct): HttpTypes.StoreProduct {
  if (!product.handle || !(VIAL_OR_SPRAY_ONLY.has(product.handle) || SPRAY_INSTEAD_OF_PEN_KIT.has(product.handle)))
    return product
  return {
    ...product,
    variants: (product.variants ?? []).filter(
      (variant) =>
        !isWithdrawnFormat(
          product.handle,
          variant.options?.find((option) => option.option?.title === "Format")?.value ?? variant.title ?? "",
        ),
    ),
  }
}
