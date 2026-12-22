import "server-only"
import { shopRequest } from "@/lib/db"

/**
 * Wise receipts (owner, 2026-12-23): after paying with the owner's Wise link, the buyer uploads the
 * receipt on the order page. The shop's server keeps it (table payment_receipt, next to
 * beslimnow_orders) and emails it to the owner, who checks Wise before shipping. A receipt never
 * marks the order paid by itself.
 */

export type Receipt = { id: string; file_name: string; uploaded_at: string }

/**
 * What a Vercel function accepts is 4.5 MB, so files are kept below 4 MB (the order page shrinks big
 * phone photos first). A receipt only has to be readable.
 */
export const RECEIPT_MAX_BYTES = 4 * 1024 * 1024

export const RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"]

const path = (orderNumber: string) => `orders/${encodeURIComponent(orderNumber)}/receipts`

async function answer(res: Response | null) {
  if (!res) throw new Error("No shop connection (SHOP_API_URL, BESLIMNOW_API_SECRET)")
  const body = (await res.json().catch(() => null)) as { receipts?: Receipt[]; message?: string } | null
  if (!res.ok) throw Object.assign(new Error(body?.message ?? `Shop answered ${res.status}`), { status: res.status })
  return body?.receipts ?? []
}

/** The receipts this order's buyer sent, oldest first; [] when they can't be read. */
export async function listReceipts(orderNumber: string): Promise<Receipt[]> {
  try {
    return await answer(await shopRequest(path(orderNumber)))
  } catch (error) {
    console.error(`[receipt ${orderNumber}] listing failed`, error)
    return []
  }
}

/** Sends one receipt (checked again on the shop's server). Throws with the shop's message when refused. */
export async function uploadReceipt(orderNumber: string, fileName: string, data: string) {
  return answer(await shopRequest(path(orderNumber), { file_name: fileName, data }))
}
