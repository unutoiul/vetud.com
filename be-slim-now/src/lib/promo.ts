import "server-only"
import { shopRequest } from "@/lib/db"
import type { AppliedCode } from "@/lib/order"

/**
 * Discount codes are Medusa promotions in the VETUD shop (Admin > Promotions), so a code works in the
 * shop's cart and in this order form alike, and making, changing or ending one in Admin counts here
 * at once. The shop's server says whether a typed code is live and how many percent it takes off
 * (vetud-shop/backend/src/lib/promo-codes.ts); the discount comes on top of the offer.
 */

/** Codes are typed and stored in capitals, as in the shop's cart. */
export const normalizeCode = (raw: string) => raw.trim().toUpperCase()

/**
 * The code and its percentage, or null when the shop says it isn't valid. Throws when the shop
 * can't be asked (not connected, down): that is "try again", not "wrong code".
 */
export async function checkPromoCode(raw: string): Promise<AppliedCode | null> {
  const code = normalizeCode(raw)
  if (!code) return null
  const request = shopRequest(`promotions/${encodeURIComponent(code)}`)
  if (!request) throw new Error("SHOP_API_URL or BESLIMNOW_API_SECRET is not set, so codes can't be checked.")
  const res = await request
  if (!res.ok) throw new Error(`Shop /beslimnow/promotions ${res.status}: ${(await res.text()).slice(0, 200)}`)
  const data = (await res.json()) as { valid?: boolean; percent?: unknown }
  const percent = Number(data.percent)
  return data.valid === true && Number.isFinite(percent) && percent > 0 && percent < 100 ? { code, percent } : null
}
