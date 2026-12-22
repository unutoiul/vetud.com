import "server-only"
import type { Payment } from "@/lib/collectnexchange"
import { shopRequest } from "@/lib/db"

/**
 * Paying with Amboss, the shop's crypto checkout (vetud-shop/backend/src/workflows/beslimnow-amboss.ts).
 * The Amboss account, keys, wallet, sandbox and testers are the shop's, so they live on its server:
 * this site asks it for an invoice, reads invoices back from it, and records what it says.
 * Amboss's webhook reaches the shop, which passes it on to /api/amboss/notify.
 */

export const AMBOSS = "amboss"

/** One invoice as the shop's server reports it. */
type Invoice = {
  id: string
  order_number: string
  attempt: number
  status: "created" | "paid" | "failed" | "expired"
  /** The order's own total and currency, read from the saved order. */
  amount: number
  currency: string
  checkout_url: string | null
  expires_at: string | null
  test: boolean
}

async function call<T>(path: string, body?: Record<string, unknown>): Promise<T | null> {
  const res = await shopRequest(path, body)
  if (!res) throw new Error("No shop connection (SHOP_API_URL, BESLIMNOW_API_SECRET)")
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Shop /beslimnow/${path.split("?")[0]} ${res.status}: ${(await res.text()).slice(0, 300)}`)
  return (await res.json()) as T
}

/**
 * Whether this buyer may pay with Amboss (off, US orders only since Cash App is a US app, or testers
 * only with a sandbox key). The shop decides. Never throws.
 */
export async function ambossAvailable(email: string, country: string) {
  try {
    const data = await call<{ enabled?: boolean }>(`amboss/config?${new URLSearchParams({ email, country })}`)
    return data?.enabled === true
  } catch (error) {
    console.error("[amboss] asking whether it is on failed", error)
    return false
  }
}

/** Opens the invoice for one try at paying the order; the same try gives back the same invoice. */
export async function openInvoice(orderNumber: string, attempt: number, returnUrl: string) {
  const data = await call<{ invoice: Invoice }>("amboss/invoices", {
    order_number: orderNumber,
    attempt,
    return_url: returnUrl,
  })
  if (!data) throw new Error(`No such order ${orderNumber}`)
  return data.invoice
}

/** The invoice with its current status, or null when it isn't one of this site's. */
export async function readInvoice(id: string) {
  const data = await call<{ invoice: Invoice }>(`amboss/invoices/${encodeURIComponent(id)}`)
  return data?.invoice ?? null
}

/** Whether an open invoice can still be paid: Amboss's invoices last only a few minutes. */
export const stillOpen = (invoice: Invoice) =>
  invoice.status === "created" &&
  !!invoice.checkout_url &&
  (!invoice.expires_at || Date.parse(invoice.expires_at) - Date.now() > 30_000)

/** The invoice as a payment of the order, for lib/payment.ts. */
export function toPayment(invoice: Invoice, reference: string): Payment {
  return {
    provider: "amboss",
    id: invoice.id,
    terminal: AMBOSS,
    reference,
    amount: invoice.amount,
    currency: invoice.currency,
    status: invoice.status,
    scheme: AMBOSS,
    checkoutUrl: invoice.checkout_url,
    test: invoice.test,
  }
}

export type AmbossInvoice = Invoice
