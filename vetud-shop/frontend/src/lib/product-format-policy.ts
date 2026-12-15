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
 * (cached) catalog response never offers them: Decapeptide-12 (vial only) and PT-141 (owner,
 * 2026-12-16: nasal spray and vial only; the dual-chamber "doesn't really mix with bac water").
 */
const VIAL_OR_SPRAY_ONLY = new Set(["decapeptide-12", "pt-141"])

/** Whether a product's format (option value or variant title) is withdrawn for that product. */
export function isWithdrawnFormat(handle: string | null | undefined, format: string) {
  return !!handle && VIAL_OR_SPRAY_ONLY.has(handle) && isUnsupportedInjectionFormat(format)
}

/** Apply the product-specific exclusions above, including stale responses. */
export function reviewedProductFormats(product: HttpTypes.StoreProduct): HttpTypes.StoreProduct {
  if (!product.handle || !VIAL_OR_SPRAY_ONLY.has(product.handle)) return product
  return {
    ...product,
    variants: (product.variants ?? []).filter(
      (variant) =>
        !isUnsupportedInjectionFormat(
          variant.options?.find((option) => option.option?.title === "Format")?.value ?? variant.title ?? "",
        ),
    ),
  }
}
