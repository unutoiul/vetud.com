import { NextResponse, type NextRequest } from "next/server"
import { readInvoice, toPayment } from "@/lib/amboss"
import { findOrderRow, isFromShop } from "@/lib/db"
import { matchesOrder, recordPayment, referenceOf } from "@/lib/payment"

/**
 * The shop's server passes on Amboss's "payment completed" webhook here (it verified Amboss's
 * signature; vetud-shop/backend/src/workflows/beslimnow-amboss.ts). Only the invoice ID is used: the
 * invoice is read back from the shop's server before anything is recorded. A 5xx makes the shop
 * answer Amboss 5xx too, so Amboss delivers it again; a 4xx is final.
 */
export async function POST(request: NextRequest) {
  if (!isFromShop(request.headers.get("x-beslimnow-secret")))
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  const body = (await request.json().catch(() => null)) as { invoice_id?: unknown } | null
  const id = typeof body?.invoice_id === "string" ? body.invoice_id.trim() : ""
  if (!id || id.length > 255) return NextResponse.json({ error: "Invalid invoice." }, { status: 400 })

  try {
    const invoice = await readInvoice(id)
    if (!invoice) return NextResponse.json({ error: "Unknown invoice." }, { status: 404 })
    const order = await findOrderRow(invoice.order_number)
    if (!order) return NextResponse.json({ error: "Unknown order." }, { status: 404 })
    const payment = toPayment(invoice, referenceOf(order.order_number, invoice.attempt))
    if (!matchesOrder(order, payment)) {
      console.error(`[payment ${order.order_number}] Amboss invoice doesn't match the order`, invoice)
      return NextResponse.json({ error: "The payment doesn't match the order." }, { status: 422 })
    }
    await recordPayment(order, invoice.attempt, payment)
  } catch (error) {
    console.error(`[amboss] notify for ${id} failed`, error)
    return NextResponse.json({ error: "Try again later." }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
