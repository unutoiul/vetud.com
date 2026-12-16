import { NextResponse, type NextRequest } from "next/server"
import { findOrderRow } from "@/lib/db"
import { isValidOrderKey, paymentState, startPayment } from "@/lib/payment"
import { limited } from "@/lib/rate-limit"

/**
 * The order page (/order/<number>?key=…): GET says where the payment stands, POST opens the payment
 * page. Both need the order's key, which only its buyer has.
 */
type Context = RouteContext<"/api/payments/[orderNumber]">

async function openOrder(request: NextRequest, ctx: Context) {
  const { orderNumber } = await ctx.params
  if (!isValidOrderKey(orderNumber, request.nextUrl.searchParams.get("key"))) return null
  return findOrderRow(orderNumber)
}

const unknown = () => NextResponse.json({ error: "Unknown order." }, { status: 404 })

export async function GET(request: NextRequest, ctx: Context) {
  // The page asks every five seconds while a payment is being confirmed.
  if (limited(request, "payment-status", 240, 10 * 60 * 1000))
    return NextResponse.json({ error: "Too many requests." }, { status: 429 })
  try {
    const order = await openOrder(request, ctx)
    return order ? NextResponse.json({ state: await paymentState(order) }) : unknown()
  } catch (error) {
    console.error("[payment] status failed", error)
    return NextResponse.json({ error: "Unavailable." }, { status: 502 })
  }
}

export async function POST(request: NextRequest, ctx: Context) {
  if (limited(request, "payment-start", 20, 10 * 60 * 1000))
    return NextResponse.json({ error: "Too many requests." }, { status: 429 })
  try {
    const order = await openOrder(request, ctx)
    if (!order) return unknown()
    const body = (await request.json().catch(() => null)) as { method?: unknown } | null
    return NextResponse.json(await startPayment(order, typeof body?.method === "string" ? body.method : undefined))
  } catch (error) {
    console.error("[payment] opening the payment page failed", error)
    return NextResponse.json({ error: "Unavailable." }, { status: 502 })
  }
}
