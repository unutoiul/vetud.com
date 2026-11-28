import "server-only"

/**
 * The PDF book is sold by vetud.com's backend (the education Medusa: Stripe Checkout, its webhook and
 * the book emails all live there). The shop's /api/book routes pass the shop's requests on to it from
 * the server, so the browser only ever talks to the shop (owner request 2026-11-29).
 * Locally, point these at the education backend on port 9100 (see .env.example).
 */
export const BOOK_BACKEND_URL = (
  process.env.BOOK_BACKEND_URL || "https://medusa-server-production-9568.up.railway.app"
).replace(/\/$/, "")

/** vetud.com's publishable key. It is public (it ships in vetud.com's pages), so the live one is the default. */
export const BOOK_BACKEND_PUBLISHABLE_KEY =
  process.env.BOOK_BACKEND_PUBLISHABLE_KEY || "pk_550d6aef22cea48b89eda8b07726e43b96f676b34ec7d274d9b6a8e50b7afd91"
