import { BOOK_BACKEND_PUBLISHABLE_KEY, BOOK_BACKEND_URL } from "@/lib/book-backend"

/**
 * The shop's side of the $4.99 PDF book (components/book/book.ts), passed on to vetud.com's backend
 * and marked as coming from the shop. The book is paid for on vetud.com only (owner, 2026-12-02), so
 * the shop no longer opens Stripe Checkout itself.
 * - POST request: the pop-up's email address; we email them the link to vetud.com's book page, and
 *   the answer carries that link.
 * - GET order?session_id=: whether a payment started in the shop before the change went through.
 */
const POST_STEPS = new Set(["request"])
const GET_STEPS: Record<string, string> = { order: "session_id" }
/** Only what the book backend accepts is passed on; `site` is always the shop. */
const BODY_FIELDS = ["email", "locale", "country", "website"]

type Context = { params: Promise<{ step: string }> }

const noStore = { "Cache-Control": "private, no-store" }

async function relay(path: string, init: RequestInit) {
  try {
    const response = await fetch(`${BOOK_BACKEND_URL}${path}`, {
      ...init,
      cache: "no-store",
      headers: { ...init.headers, "x-publishable-api-key": BOOK_BACKEND_PUBLISHABLE_KEY },
    })
    return new Response(await response.text(), {
      status: response.status,
      headers: { "Content-Type": response.headers.get("content-type") ?? "application/json", ...noStore },
    })
  } catch {
    return Response.json({ message: "The book service is not reachable." }, { status: 502, headers: noStore })
  }
}

export async function POST(request: Request, { params }: Context) {
  const { step } = await params
  if (!POST_STEPS.has(step)) return Response.json({ message: "Not found" }, { status: 404 })
  const body: unknown = await request.json().catch(() => null)
  if (!body || typeof body !== "object") return Response.json({ message: "Invalid request" }, { status: 400 })
  const fields = Object.fromEntries(
    Object.entries(body).filter(([key, value]) => BODY_FIELDS.includes(key) && typeof value === "string"),
  )
  return relay(`/store/book/${step}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...fields, site: "shop" }),
  })
}

export async function GET(request: Request, { params }: Context) {
  const { step } = await params
  const name = GET_STEPS[step]
  if (!name) return Response.json({ message: "Not found" }, { status: 404 })
  const value = new URL(request.url).searchParams.get(name) ?? ""
  return relay(`/store/book/${step}?${new URLSearchParams({ [name]: value })}`, { method: "GET" })
}
