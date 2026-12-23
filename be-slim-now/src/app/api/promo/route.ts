import { NextResponse, type NextRequest } from "next/server"
import { checkPromoCode } from "@/lib/promo"
import { limited } from "@/lib/rate-limit"

/** Checks a discount code typed in the order form against the shop's Medusa promotions. */
export async function POST(request: NextRequest) {
  if (limited(request, "promo", 20, 10 * 60 * 1000)) return NextResponse.json({ valid: false }, { status: 429 })
  const body = (await request.json().catch(() => null)) as { code?: unknown } | null
  const code = typeof body?.code === "string" ? body.code.slice(0, 32) : ""
  try {
    const found = await checkPromoCode(code)
    return NextResponse.json(found ? { valid: true, code: found.code, percent: found.percent } : { valid: false })
  } catch (error) {
    console.error("[promo] couldn't check a code", error)
    return NextResponse.json({ valid: false }, { status: 503 })
  }
}
