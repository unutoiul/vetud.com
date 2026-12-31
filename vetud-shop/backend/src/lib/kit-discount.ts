/**
 * "Build your own kit" (owner, 2026-12-31): vials can be mixed freely, and the more of them are in
 * the cart, the more comes off every vial. Each step is an automatic Medusa promotion (Admin >
 * Promotions, codes KIT-5 and KIT-10), so its percentage can be changed or the step switched off
 * there; the cart works it out again on every change (workflows/hooks/kit-discount.ts).
 */
export const KIT_CODE_PREFIX = "KIT-"

/** The cart fact the promotions check: the highest step the cart's vials reach, as text ("10"). */
export const KIT_TIER_ATTRIBUTE = "kit_tier"

/** The mark on every cart line that counts as a kit vial, so only the vials are discounted. */
export const KIT_VIAL_ATTRIBUTE = "items.kit_vial"
export const KIT_VIAL_VALUE = "yes"

/** The steps a new shop starts with. Ten vials follow the owner's rule for a set of ten: 20% off. */
export const KIT_TIERS: KitTier[] = [
  { min_vials: 5, percent_off: 10 },
  { min_vials: 10, percent_off: 20 },
]

export type KitTier = { min_vials: number; percent_off: number }

/** Sold in the Vial format but a supply, not a research vial. Its own set of ten is already 20% off. */
const NOT_KIT_VIALS = new Set(["bacteriostatic-water"])

export type KitCartLine = {
  quantity?: unknown
  product_handle?: string | null
  variant_title?: string | null
  variant_option_values?: Record<string, unknown> | null
}

/** A research vial of any peptide and size. Pen kit boxes, dual-chamber vials and sprays are not. */
export function isKitVial(line: KitCartLine) {
  if (!line.product_handle || NOT_KIT_VIALS.has(line.product_handle)) return false
  const format = line.variant_option_values?.Format
  // "Vial · 10 mg": the title is the fallback for lines saved without their option values.
  return typeof format === "string" ? format === "Vial" : /^Vial\b/.test(line.variant_title ?? "")
}

export function countKitVials(lines: KitCartLine[] | null | undefined) {
  return (lines ?? []).reduce((total, line) => total + (isKitVial(line) ? Number(line.quantity) || 0 : 0), 0)
}

/** The highest step a number of vials reaches, or null below the first one. */
export function kitTierFor(vials: number, tiers: KitTier[]) {
  return tiers.reduce<KitTier | null>(
    (best, tier) => (vials >= tier.min_vials && tier.min_vials > (best?.min_vials ?? 0) ? tier : best),
    null,
  )
}

/** What the promotion module needs to read the steps (query.graph entity "promotion"). */
export const KIT_PROMOTION_FIELDS = [
  "code",
  "status",
  "is_automatic",
  "application_method.type",
  "application_method.value",
  "rules.attribute",
  "rules.values.value",
  "campaign.starts_at",
  "campaign.ends_at",
]

export type KitPromotionRow = {
  code?: string | null
  status?: string | null
  is_automatic?: boolean | null
  application_method?: { type?: string | null; value?: number | string | null } | null
  rules?: ({ attribute?: string | null; values?: ({ value?: string | null } | null)[] | null } | null)[] | null
  campaign?: { starts_at?: string | Date | null; ends_at?: string | Date | null } | null
}

/** The steps running right now, smallest first, read from the promotions rather than from this file. */
export function kitTiersOf(promotions: KitPromotionRow[], now = new Date()): KitTier[] {
  return promotions
    .flatMap((promotion) => {
      const { application_method: method, campaign } = promotion
      if (promotion.status !== "active" || !promotion.is_automatic || method?.type !== "percentage") return []
      if (campaign?.starts_at && new Date(campaign.starts_at) > now) return []
      if (campaign?.ends_at && new Date(campaign.ends_at) <= now) return []
      const rule = promotion.rules?.find((item) => item?.attribute === KIT_TIER_ATTRIBUTE)
      const min_vials = Number(rule?.values?.[0]?.value)
      const percent_off = Number(method.value)
      return Number.isInteger(min_vials) && min_vials > 0 && percent_off > 0 && percent_off < 100
        ? [{ min_vials, percent_off }]
        : []
    })
    .sort((a, b) => a.min_vials - b.min_vials)
}
