import type { createContentTranslator } from "@/i18n/content"
import { topKitDiscount, type KitTier } from "@/lib/kit"

type Translate = ReturnType<typeof createContentTranslator>

const plain = { translateValues: false }
const percent = (ct: Translate, value: number) =>
  new Intl.NumberFormat(ct.locale, { style: "percent" }).format(value / 100)

/** The kit in two or three short sentences, with the discount steps that are running. */
export function kitIntroduction(ct: Translate, tiers: KitTier[]) {
  const first = tiers[0]
  const last = tiers[tiers.length - 1]
  if (!first) return ct("Pick any vials, in any mix, and add them to your cart in one go.")
  if (first === last)
    return ct.template(
      "Pick any vials, in any mix. Take {v0} and {v1} comes off every vial.",
      { v0: first.min_vials, v1: percent(ct, first.percent_off) },
      plain,
    )
  return ct.template(
    "Pick any vials, in any mix. Take {v0} and {v1} comes off every vial. Take {v2} and it’s {v3}.",
    {
      v0: first.min_vials,
      v1: percent(ct, first.percent_off),
      v2: last.min_vials,
      v3: percent(ct, last.percent_off),
    },
    plain,
  )
}

/** One line for a menu or a card. */
export function kitTeaser(ct: Translate, tiers: KitTier[]) {
  const top = topKitDiscount(tiers)
  return top
    ? ct.template("Mix any vials, up to {v0} off", { v0: percent(ct, top) }, plain)
    : ct("Mix any vials in one order")
}

/** "5 vials, 10% off · 10 vials, 20% off", for the product page. */
export function kitSteps(ct: Translate, tiers: KitTier[]) {
  return tiers.length
    ? tiers
        .map((tier) =>
          ct.template("{v0} vials, {v1} off", { v0: tier.min_vials, v1: percent(ct, tier.percent_off) }, plain),
        )
        .join(" · ")
    : kitTeaser(ct, tiers)
}
