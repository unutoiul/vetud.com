type SaleLine = {
  unit_price?: number | null
  compare_at_unit_price?: number | null
  quantity?: number | null
  adjustments?: ({ code?: string | null; amount?: number | null } | null)[] | null
}

const cents = (value: number) => Math.round(value * 100) / 100

/**
 * What the running sale takes off one cart line. For sale prices Medusa keeps the regular price in
 * compare_at_unit_price when the item is added, so the cart can show it without asking for prices again.
 */
export function lineSaving(item: SaleLine) {
  const unit = Number(item.unit_price ?? 0)
  const regular = Number(item.compare_at_unit_price ?? 0)
  const quantity = Number(item.quantity ?? 0)
  if (!(regular > unit) || !(quantity > 0)) return null
  return {
    regularTotal: cents(regular * quantity),
    saved: cents((regular - unit) * quantity),
    percent: Math.round((1 - unit / regular) * 100),
  }
}

/** The whole cart's sale saving, and how much that is of the regular prices, or null with nothing on sale. */
export function cartSaving(items: SaleLine[] | null | undefined) {
  let saved = 0
  let regular = 0
  for (const item of items ?? []) {
    const line = lineSaving(item)
    saved += line?.saved ?? 0
    regular += line?.regularTotal ?? Number(item.unit_price ?? 0) * Number(item.quantity ?? 0)
  }
  if (!(saved > 0) || !(regular > 0)) return null
  return { saved: cents(saved), percent: Math.round((saved / regular) * 100) }
}

/** What the kit discount (automatic promotions KIT-5 and KIT-10) takes off the cart, or 0. */
export function kitSaving(items: SaleLine[] | null | undefined) {
  const adjustments = (items ?? []).flatMap((item) => item.adjustments ?? [])
  return cents(
    adjustments.reduce((sum, item) => sum + (item?.code?.startsWith("KIT-") ? Number(item.amount ?? 0) : 0), 0),
  )
}
