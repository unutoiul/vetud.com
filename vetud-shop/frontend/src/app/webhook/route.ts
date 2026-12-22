import { MEDUSA_BACKEND_URL } from "@/lib/config"

/**
 * Amboss's live webhook was set up at www.vetudpeptides.com/webhook (owner, 2026-12-23). The backend
 * verifies every delivery over its raw body, so the exact bytes and Amboss's x-webhook-* signature
 * headers are passed on unchanged, and the backend's status goes back to Amboss (which retries a
 * failure). Nothing is read or logged here.
 */
const HOOK = `${MEDUSA_BACKEND_URL}/hooks/payment/amboss_amboss`
/** Amboss events are a few hundred bytes; anything far larger isn't one. */
const MAX_BYTES = 256 * 1024

export async function POST(request: Request) {
  const declared = Number(request.headers.get("content-length") ?? 0)
  if (declared > MAX_BYTES) return new Response(null, { status: 413 })
  const body = await request.arrayBuffer()
  if (body.byteLength > MAX_BYTES) return new Response(null, { status: 413 })
  const headers = new Headers({ "content-type": request.headers.get("content-type") ?? "application/json" })
  request.headers.forEach((value, name) => {
    if (name.toLowerCase().startsWith("x-webhook-")) headers.set(name, value)
  })
  try {
    const response = await fetch(HOOK, {
      method: "POST",
      body,
      headers,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    })
    return new Response(null, { status: response.status, headers: { "Cache-Control": "no-store" } })
  } catch {
    return new Response(null, { status: 502, headers: { "Cache-Control": "no-store" } })
  }
}
