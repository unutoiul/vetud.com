/** Shared by the order widget and the Payment receipts page. */
export type AdminReceipt = {
  id: string
  site: "shop" | "beslimnow"
  order_ref: string
  order_number: string
  email: string
  file_name: string
  mime_type: string
  size: number
  uploaded_at: string
}

// The dashboard is served by the backend, so the admin session cookie authenticates these calls.
export async function listReceipts(orderId?: string): Promise<AdminReceipt[]> {
  const query = orderId ? `?${new URLSearchParams({ order_id: orderId })}` : ""
  const response = await fetch(`/admin/payment-receipts${query}`, { credentials: "include" })
  const body = (await response.json().catch(() => null)) as { receipts?: AdminReceipt[]; message?: string } | null
  if (!response.ok) throw new Error(body?.message ?? `Request failed (${response.status})`)
  return body?.receipts ?? []
}

export const receiptUrl = (id: string, download = false) =>
  `/admin/payment-receipts/${encodeURIComponent(id)}${download ? "?download=1" : ""}`

export function fileSize(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export const uploadedAt = (iso: string) =>
  new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso))
