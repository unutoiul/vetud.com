import type { AddressValues } from "./address"
import { sdk } from "./medusa/sdk"

/**
 * Filling in a returning shopper's delivery address at checkout (owner, 2027-01-01). Typing an email
 * alone never shows an address: anyone can type someone else's. The backend gives them to
 * - the browser that placed the earlier guest orders (it kept each order's cart id, below), or
 * - someone signed in with the code we email to that address.
 *
 * Only order and cart ids are kept here; the addresses themselves stay on the server.
 */
const STORAGE_KEY = "vetud_past_orders"
const KEEP = 5

type PlacedOrder = { order_id: string; cart_id: string }

const isPlacedOrder = (value: unknown): value is PlacedOrder =>
  Boolean(value) &&
  typeof (value as PlacedOrder).order_id === "string" &&
  typeof (value as PlacedOrder).cart_id === "string"

export function readPlacedOrders(): PlacedOrder[] {
  try {
    const saved: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]")
    return Array.isArray(saved) ? saved.filter(isPlacedOrder).slice(0, KEEP) : []
  } catch {
    return []
  }
}

/** Notes a guest order placed in this browser, so its address can be filled in next time. */
export function rememberPlacedOrder(orderId: string, cartId: string) {
  try {
    const others = readPlacedOrders().filter((order) => order.order_id !== orderId)
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify([{ order_id: orderId, cart_id: cartId }, ...others].slice(0, KEEP)),
    )
  } catch {
    // Private windows and blocked storage simply don't remember.
  }
}

export function forgetPlacedOrders() {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing was kept.
  }
}

/** Long enough for a slow phone; after this the shopper just gets the empty form. */
const patience = () => AbortSignal.timeout(8000)

/** The addresses of guest orders this browser placed with this email, the latest first. */
export async function placedHereAddresses(email: string, orders: PlacedOrder[]) {
  const { addresses } = await sdk.client.fetch<{ addresses: AddressValues[] }>("/store/guest-orders/addresses", {
    method: "POST",
    body: { email, orders },
    signal: patience(),
  })
  return addresses
}

/** The addresses of the signed-in shopper's own orders, the latest first. */
export async function memberPastAddresses() {
  const { addresses } = await sdk.client.fetch<{ addresses: AddressValues[] }>("/store/account/past-addresses", {
    cache: "no-store",
    signal: patience(),
  })
  return addresses
}
