/**
 * Whether someone is a customer, has ordered, only started, or is just looking (owner request
 * 2026-12-30). The answer always comes from the carts, orders and payments themselves, never from a
 * counter, so an event that arrives twice, late or out of order can't make it wrong.
 */
export const SHOP_STATUSES = ["looking", "started", "ordered", "paid"] as const
export type ShopStatus = (typeof SHOP_STATUSES)[number]
export type ShopContactSource = "newsletter" | "account" | "checkout"

type When = string | Date
type Address = { address_1?: string | null; country_code?: string | null } | null

export type ContactCart = {
  email?: string | null
  created_at: When
  completed_at?: When | null
  items?: unknown[] | null
  customer?: { has_account?: boolean | null } | null
  shipping_address?: Address
  shipping_methods?: unknown[] | null
  payment_collection?: { payment_sessions?: unknown[] | null } | null
}

export type ContactOrder = {
  display_id?: number | string | null
  status?: string | null
  created_at: When
  shipping_address?: Address
  payment_collections?: ({ payments?: ({ captured_at?: When | null } | null)[] | null } | null)[] | null
}

export type ContactCustomer = {
  created_at: When
  has_account?: boolean | null
  metadata?: Record<string, unknown> | null
}

export type ShopContactFacts = { carts: ContactCart[]; orders: ContactOrder[]; customers: ContactCustomer[] }

export type ShopContactValues = {
  status: ShopStatus
  source: ShopContactSource
  country: string | null
  started_at: Date | null
  ordered_at: Date | null
  paid_at: Date | null
  orders: number
  last_order: number | null
  last_step_at: Date
}

/**
 * A cart whose shopper began checkout. A guest types their email at the first checkout step, so the
 * email is enough. A signed-in member's cart has their email from the first product, so theirs only
 * counts once a delivery address, delivery option or payment method is on it.
 */
export function hasStartedCheckout(cart: ContactCart) {
  if (!cart.email || !cart.items?.length) return false
  if (cart.completed_at || !cart.customer?.has_account) return true
  return Boolean(
    cart.shipping_address?.address_1 ||
    cart.shipping_methods?.length ||
    cart.payment_collection?.payment_sessions?.length,
  )
}

/** Whether there is anything to keep a row for: a checkout, an order, an account or an offers sign-up. */
export function isShopContact({ carts, orders, customers }: ShopContactFacts) {
  return (
    orders.length > 0 ||
    carts.some(hasStartedCheckout) ||
    customers.some((customer) => customer.has_account || customer.metadata?.marketing_consent_at)
  )
}

const earliest = (dates: (Date | null)[]) =>
  dates.reduce<Date | null>((first, date) => (date && (!first || date < first) ? date : first), null)
const latest = (dates: (Date | null)[]) =>
  dates.reduce<Date | null>((last, date) => (date && (!last || date > last) ? date : last), null)
const toDate = (value: unknown) => {
  const date = value ? new Date(value as When) : null
  return date && !Number.isNaN(date.getTime()) ? date : null
}

/**
 * Paid: money was received for any order, even one refunded or cancelled since; they have been a customer.
 * Ordered: an order that isn't cancelled, with no payment yet. A cancelled, unpaid order counts as started.
 */
export function shopContactValues(
  { carts, orders, customers }: ShopContactFacts,
  existing?: { source: ShopContactSource; started_at?: When | null } | null,
): ShopContactValues {
  const started = carts.filter(hasStartedCheckout)
  const open = orders.filter((order) => order.status !== "canceled")
  const payments = orders.flatMap((order) => order.payment_collections ?? []).flatMap((item) => item?.payments ?? [])

  const paidAt = earliest(payments.map((payment) => toDate(payment?.captured_at)))
  const orderedAt = earliest(open.map((order) => toDate(order.created_at)))
  const startedAt = earliest([
    toDate(existing?.started_at),
    ...started.map((cart) => toDate(cart.created_at)),
    ...orders.map((order) => toDate(order.created_at)),
  ])
  const status: ShopStatus = paidAt ? "paid" : orderedAt ? "ordered" : startedAt ? "started" : "looking"

  const consentAt = earliest(
    customers.map((customer) =>
      customer.metadata?.marketing_consent_at ? toDate(customer.metadata.marketing_consent_at) : null,
    ),
  )
  const source: ShopContactSource =
    existing?.source ??
    (consentAt && (!startedAt || consentAt < startedAt) ? "newsletter" : startedAt ? "checkout" : "account")

  const newest = <T extends { created_at: When }>(rows: T[]) =>
    [...rows].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  const country =
    [...newest(orders), ...newest(started)].map((row) => row.shipping_address?.country_code).find(Boolean) ??
    customers.map((customer) => customer.metadata?.marketing_consent_country).find((code) => typeof code === "string")
  const lastOrder = newest(open)[0]?.display_id

  return {
    status,
    source,
    country: country ? String(country).toUpperCase() : null,
    started_at: startedAt,
    ordered_at: orderedAt,
    paid_at: paidAt,
    orders: open.length,
    last_order: lastOrder === undefined || lastOrder === null ? null : Number(lastOrder),
    last_step_at:
      latest([paidAt, ...open.map((order) => toDate(order.created_at)), startedAt]) ??
      consentAt ??
      earliest(customers.map((customer) => toDate(customer.created_at))) ??
      new Date(),
  }
}

/** What Resend should know about a contact, in one string, to see at a glance whether it is up to date. */
export const resendState = ({ status, country }: { status: string; country?: string | null }) =>
  `${status}:${country ?? ""}`
