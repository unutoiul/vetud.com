/**
 * The pens sold both here (as Pen kit boxes) and on beslimnow.com, at the same regular prices
 * (owner, 2026-12-23: "raise vetud to be slim now prices"). Keyed by variant SKU. The amounts are
 * PRICE_LISTS in be-slim-now/src/config/site.ts, in the three currencies the shop sells in: change
 * both together. Each site takes its own offer off these.
 */
export const BESLIMNOW_PEN_PRICES: Record<string, { usd: number; eur: number; gbp: number }> = {
  "VTD-TZ2-BOX-20MG": { usd: 398, eur: 339, gbp: 299 },
  "VTD-TZ2-BOX-40MG": { usd: 588, eur: 509, gbp: 439 },
  "VTD-RT-BOX-20MG": { usd: 488, eur: 419, gbp: 369 },
  "VTD-RT-BOX-40MG": { usd: 688, eur: 589, gbp: 509 },
}

/**
 * BeSlimNow's own amount for a pen in another currency, used instead of converting from USD. Only
 * while its USD price is still BeSlimNow's: once someone changes that in Admin, the other
 * currencies are converted from the new price like every other product's.
 */
export function beslimnowAmount(sku: string | null | undefined, usd: number, currencyCode: string): number | undefined {
  const pen = sku ? BESLIMNOW_PEN_PRICES[sku] : undefined
  if (!pen || pen.usd !== usd) return undefined
  return (pen as Record<string, number>)[currencyCode.toLowerCase()]
}
