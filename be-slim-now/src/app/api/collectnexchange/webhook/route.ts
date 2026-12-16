import { NextResponse, type NextRequest } from "next/server"
import { collectConfig, isSignedByCollect, toPayment } from "@/lib/collectnexchange"
import { findOrderRow } from "@/lib/db"
import { matchesOrder, parseReference, recordPayment } from "@/lib/payment"

/**
 * Collect&Exchange reports every change of a payment here (docs/acquiring/webhooks). They try again
 * up to five times after a 5xx, so anything that may work later answers 500; a 4xx is final.
 */
export async function POST(request: NextRequest) {
  const config = collectConfig()
  if (!config) return NextResponse.json({ error: "Online payment is off." }, { status: 503 })

  const raw = await request.text()
  if (!isSignedByCollect(config, raw, request.headers.get("signature-body")))
    return NextResponse.json({ error: "Invalid signature." }, { status: 401 })

  let event: { event?: string; data?: Parameters<typeof toPayment>[0] }
  try {
    event = JSON.parse(raw)
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 })
  }
  // The other events follow the buyer through the payment page; only results matter here.
  if (event.event !== "order.status.update") return NextResponse.json({ ok: true })

  const payment = toPayment(event.data)
  const reference = payment && parseReference(payment.reference)
  if (!payment || !reference) return NextResponse.json({ ok: true, ignored: true })

  try {
    const order = await findOrderRow(reference.orderNumber)
    if (!order) return NextResponse.json({ error: "Unknown order." }, { status: 404 })
    if (!matchesOrder(order, payment)) {
      console.error(`[payment ${reference.orderNumber}] webhook doesn't match the order`, payment)
      return NextResponse.json({ error: "The payment doesn't match the order." }, { status: 422 })
    }
    await recordPayment(order, reference.attempt, payment)
  } catch (error) {
    console.error(`[payment ${reference.orderNumber}] webhook failed`, error)
    return NextResponse.json({ error: "Try again later." }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
