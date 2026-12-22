import { NextResponse, type NextRequest } from "next/server"
import { isValidOrderKey } from "@/lib/payment"
import { limited } from "@/lib/rate-limit"
import { RECEIPT_MAX_BYTES, RECEIPT_TYPES, listReceipts, uploadReceipt } from "@/lib/receipts"

/**
 * The order page's Wise receipt (/order/<number>?key=…): GET lists what was sent, POST uploads a
 * file (form field "file"). Both need the order's key, which only its buyer has.
 */
type Context = RouteContext<"/api/payments/[orderNumber]/receipt">

const unknown = () => NextResponse.json({ error: "Unknown order." }, { status: 404 })

export async function GET(request: NextRequest, ctx: Context) {
  const { orderNumber } = await ctx.params
  if (!isValidOrderKey(orderNumber, request.nextUrl.searchParams.get("key"))) return unknown()
  return NextResponse.json({ receipts: await listReceipts(orderNumber) })
}

export async function POST(request: NextRequest, ctx: Context) {
  if (limited(request, "receipt-upload", 10, 10 * 60 * 1000))
    return NextResponse.json({ error: "Too many uploads. Please message us instead." }, { status: 429 })
  const { orderNumber } = await ctx.params
  if (!isValidOrderKey(orderNumber, request.nextUrl.searchParams.get("key"))) return unknown()

  const form = await request.formData().catch(() => null)
  const file = form?.get("file")
  if (!(file instanceof File) || !file.size) return NextResponse.json({ error: "no_file" }, { status: 400 })
  if (file.size > RECEIPT_MAX_BYTES) return NextResponse.json({ error: "too_big" }, { status: 413 })
  if (file.type && !RECEIPT_TYPES.includes(file.type)) return NextResponse.json({ error: "bad_type" }, { status: 415 })

  try {
    const data = Buffer.from(await file.arrayBuffer()).toString("base64")
    return NextResponse.json({ receipts: await uploadReceipt(orderNumber, file.name || "receipt", data) })
  } catch (error) {
    const { status, message = "" } = error as { status?: number; message?: string }
    console.error(`[receipt ${orderNumber}] upload failed`, error)
    // The shop says why it refused: not a picture or a PDF, too large, or the order can't take one
    // (cancelled, already paid, too many receipts).
    const code = /photo or screenshot/i.test(message)
      ? "bad_type"
      : /larger than/i.test(message)
        ? "too_big"
        : status && status < 500
          ? "refused"
          : "unavailable"
    return NextResponse.json({ error: code }, { status: status && status < 500 ? status : 502 })
  }
}
