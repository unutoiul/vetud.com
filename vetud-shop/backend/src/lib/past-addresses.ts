import { normalizeEmail } from "./sign-in-code"

/**
 * Delivery addresses a shopper used before, offered again at checkout (owner, 2027-01-01). An email
 * alone never shows them: anyone can type someone else's email. They're shown to the browser that
 * placed the orders, or to someone signed in with the code we email to that address.
 */
const ADDRESS_FIELDS = [
  "first_name",
  "last_name",
  "company",
  "address_1",
  "address_2",
  "city",
  "province",
  "postal_code",
  "country_code",
  "phone",
] as const

export type PastAddress = Record<(typeof ADDRESS_FIELDS)[number], string>

export type PastOrderRow = {
  id: string
  email?: string | null
  created_at: string | Date
  cart?: { id: string } | null
  shipping_address?: Partial<Record<keyof PastAddress, string | null>> | null
}

/** Which orders this browser placed: the order, and its cart, which only the checkout knows. */
export type PlacedOrder = { order_id: string; cart_id: string }

export const PAST_ORDER_FIELDS = [
  "id",
  "email",
  "created_at",
  "cart.id",
  ...ADDRESS_FIELDS.map((field) => `shipping_address.${field}`),
]

/** How many different addresses are offered. */
export const PAST_ADDRESS_LIMIT = 5
/** How many of the newest orders are looked through for them. */
export const PAST_ORDERS_READ = 30
/** A browser that placed an order can fill in its address again for this long. */
export const PLACED_ORDER_DAYS = 365

/** The different addresses in these orders, the most recently used first. */
export function pastAddresses(orders: PastOrderRow[]): PastAddress[] {
  const found = new Map<string, PastAddress>()
  const newestFirst = [...orders].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  for (const { shipping_address } of newestFirst) {
    if (!shipping_address?.address_1?.trim()) continue
    const address = Object.fromEntries(
      ADDRESS_FIELDS.map((field) => [field, (shipping_address[field] ?? "").trim()]),
    ) as PastAddress
    // The same name and place with another phone number is one address; the latest number is kept.
    const key = ADDRESS_FIELDS.filter((field) => field !== "phone")
      .map((field) => address[field].toLowerCase().replace(/\s+/g, " "))
      .join("|")
    if (!found.has(key)) found.set(key, address)
  }
  return [...found.values()].slice(0, PAST_ADDRESS_LIMIT)
}

/** Only the orders this browser really placed (the cart matches) with this email, in the last year. */
export function ordersPlacedHere<T extends PastOrderRow>(
  orders: T[],
  placed: PlacedOrder[],
  email: string,
  now = new Date(),
): T[] {
  const carts = new Map(placed.map(({ order_id, cart_id }) => [order_id, cart_id]))
  const oldest = now.getTime() - PLACED_ORDER_DAYS * 24 * 60 * 60 * 1000
  return orders.filter(
    (order) =>
      Boolean(order.cart?.id) &&
      order.cart?.id === carts.get(order.id) &&
      normalizeEmail(order.email ?? "") === normalizeEmail(email) &&
      new Date(order.created_at).getTime() >= oldest,
  )
}
