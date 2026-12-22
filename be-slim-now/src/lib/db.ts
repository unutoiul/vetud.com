import "server-only"
import { createHash, timingSafeEqual } from "node:crypto"
import type { PaymentStatus } from "@/lib/collectnexchange"

/**
 * Orders and pop-up signups are saved by the VETUD shop's backend, in its tables `beslimnow_orders`
 * and `beslimnow_subscribers` (vetud-shop/backend/src/modules/beslimnow), every row marked
 * `source = 'beslimnow'`. This server posts to SHOP_API_URL/beslimnow/* with BESLIMNOW_API_SECRET,
 * the same value as on the shop's medusa-server. Without both (local development) the row is printed
 * to the console instead, like the emails.
 */

type Json = Record<string, unknown>

function connection() {
  const url = process.env.SHOP_API_URL?.trim().replace(/\/$/, "")
  const secret = process.env.BESLIMNOW_API_SECRET?.trim()
  return url && secret ? { url, secret } : null
}

/** Whether orders are really saved. Online payment needs it: the payment page reads the order back. */
export const databaseReady = () => connection() !== null

/**
 * A server-to-server call to the shop's /beslimnow/* routes (null without the connection). Online
 * payment with Amboss goes through it too: the keys live on the shop's server (lib/amboss.ts).
 */
export function shopRequest(path: string, body?: Json) {
  const shop = connection()
  return shop ? send(shop, path, body) : null
}

/** Whether a request carries BESLIMNOW_API_SECRET: the shop's server calling back. */
export function isFromShop(header: string | null) {
  const secret = process.env.BESLIMNOW_API_SECRET?.trim()
  if (!secret || !header) return false
  const digest = (value: string) => createHash("sha256").update(value).digest()
  return timingSafeEqual(digest(header.trim()), digest(secret))
}

function send(shop: { url: string; secret: string }, path: string, body?: Json) {
  return fetch(`${shop.url}/beslimnow/${path}`, {
    method: body ? "POST" : "GET",
    headers: { "x-beslimnow-secret": shop.secret, ...(body && { "content-type": "application/json" }) },
    body: body && JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  })
}

const failure = async (path: string, res: Response) =>
  new Error(`Shop /beslimnow/${path} ${res.status}: ${(await res.text()).slice(0, 300)}`)

async function post(path: "orders" | "subscribers", body: Json) {
  const shop = connection()
  if (!shop) {
    console.info(`[db:dev] beslimnow_${path}\n${JSON.stringify(body, null, 2)}`)
    return
  }
  const res = await send(shop, path, body)
  if (!res.ok) throw await failure(path, res)
}

/** One row per address; asking again only updates last_seen_at and times_subscribed. */
export function saveSubscriberRow(email: string, country: string | null) {
  return post("subscribers", { email, country: country || null, signup_form: "promo-popup" })
}

export type OrderRow = {
  order_number: string
  placed_at: string
  product: string
  strength: string
  quantity: number
  currency: string
  unit_regular: number
  unit_price: number
  regular_total: number
  subtotal: number
  code_discount: number
  total: number
  promo_code: string | null
  name: string
  email: string
  phone: string
  contact_app: string
  contact_handle: string | null
  country: string
  address: string
  city: string
  postal_code: string
  note: string | null
  research_use_confirmed: boolean
  confirmation_sent: boolean
}

export function saveOrderRow(row: OrderRow) {
  return post("orders", row)
}

/** An order as saved, with what is known about its online payment. */
export type SavedOrder = OrderRow & {
  status: "awaiting_payment" | "paid" | "shipped" | "cancelled"
  /** Who took the latest try: "collectnexchange" (cards) or "amboss"; null before the first. */
  payment_provider: string | null
  /** How many times a payment was opened; 0 = never. */
  payment_attempts: number
  payment_id: string | null
  payment_status: PaymentStatus | null
  paid_at: string | null
}

/** The order, or null when there is none with that number. */
export async function findOrderRow(orderNumber: string): Promise<SavedOrder | null> {
  const shop = connection()
  if (!shop) return null
  const path = `orders/${encodeURIComponent(orderNumber)}`
  const res = await send(shop, path)
  if (res.status === 404) return null
  if (!res.ok) throw await failure(path, res)
  return ((await res.json()) as { order: SavedOrder }).order
}

type OrderUpdate = {
  confirmation_sent?: boolean
  payment?: { provider: string; id: string; attempt: number; status: PaymentStatus }
}

/** Records the confirmation email or a payment's status. `first_paid` is true once per order: when it became paid. */
export async function updateOrderRow(orderNumber: string, update: OrderUpdate) {
  const shop = connection()
  if (!shop) throw new Error("No shop connection (SHOP_API_URL, BESLIMNOW_API_SECRET)")
  const path = `orders/${encodeURIComponent(orderNumber)}`
  const res = await send(shop, path, update)
  if (!res.ok) throw await failure(path, res)
  return (await res.json()) as { order: Pick<SavedOrder, "payment_id" | "status">; first_paid: boolean }
}
