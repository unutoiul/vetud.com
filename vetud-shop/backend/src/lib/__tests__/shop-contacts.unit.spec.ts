import {
  hasStartedCheckout,
  isShopContact,
  shopContactValues,
  type ContactCart,
  type ContactOrder,
} from "../shop-contacts"

const cart = (extra: Partial<ContactCart> = {}): ContactCart => ({
  email: "a@example.com",
  created_at: "2026-12-01T10:00:00Z",
  items: [{}],
  customer: { has_account: false },
  ...extra,
})
const order = (extra: Partial<ContactOrder> = {}): ContactOrder => ({
  display_id: 41,
  status: "pending",
  created_at: "2026-12-02T10:00:00Z",
  shipping_address: { country_code: "us" },
  payment_collections: [{ payments: [{ captured_at: null }] }],
  ...extra,
})
const none = { carts: [], orders: [], customers: [] }

describe("hasStartedCheckout", () => {
  it("counts a guest from the email step", () => {
    expect(hasStartedCheckout(cart())).toBe(true)
    expect(hasStartedCheckout(cart({ email: null }))).toBe(false)
    expect(hasStartedCheckout(cart({ items: [] }))).toBe(false)
  })

  it("counts a signed-in member only once they go past the cart", () => {
    const member = { customer: { has_account: true } }
    expect(hasStartedCheckout(cart(member))).toBe(false)
    expect(hasStartedCheckout(cart({ ...member, shipping_address: { address_1: "1 Main St" } }))).toBe(true)
  })
})

describe("shopContactValues", () => {
  it("goes looking, started, ordered, paid", () => {
    const customers = [{ created_at: "2026-11-30T00:00:00Z", has_account: true }]
    expect(shopContactValues({ ...none, customers })).toMatchObject({ status: "looking", source: "account" })
    expect(shopContactValues({ ...none, carts: [cart()] })).toMatchObject({ status: "started", source: "checkout" })
    expect(shopContactValues({ ...none, carts: [cart()], orders: [order()] })).toMatchObject({
      status: "ordered",
      country: "US",
      orders: 1,
      last_order: 41,
    })
    const paid = order({ payment_collections: [{ payments: [{ captured_at: "2026-12-03T10:00:00Z" }] }] })
    expect(shopContactValues({ ...none, orders: [paid] })).toMatchObject({
      status: "paid",
      paid_at: new Date("2026-12-03T10:00:00Z"),
    })
  })

  it("stays paid when a new order is waiting for payment", () => {
    const paid = order({ payment_collections: [{ payments: [{ captured_at: "2026-12-03T10:00:00Z" }] }] })
    const next = order({ display_id: 50, created_at: "2026-12-09T10:00:00Z" })
    expect(shopContactValues({ ...none, orders: [paid, next] })).toMatchObject({
      status: "paid",
      orders: 2,
      last_order: 50,
    })
  })

  it("counts a cancelled, unpaid order as started, and a cancelled paid one as a customer", () => {
    expect(shopContactValues({ ...none, orders: [order({ status: "canceled" })] })).toMatchObject({
      status: "started",
      orders: 0,
      last_order: null,
    })
    const refunded = order({
      status: "canceled",
      payment_collections: [{ payments: [{ captured_at: "2026-12-03T10:00:00Z" }] }],
    })
    expect(shopContactValues({ ...none, orders: [refunded] }).status).toBe("paid")
  })

  it("keeps where they first came from", () => {
    const customers = [
      {
        created_at: "2026-11-20T00:00:00Z",
        metadata: { marketing_consent_at: "2026-11-20T00:00:00Z", marketing_consent_country: "gb" },
      },
    ]
    expect(shopContactValues({ ...none, customers, carts: [cart()] })).toMatchObject({
      status: "started",
      source: "newsletter",
      country: "GB",
    })
    // Signed up for offers after the checkout: the checkout came first.
    const later = [{ created_at: "2026-12-05T00:00:00Z", metadata: { marketing_consent_at: "2026-12-05T00:00:00Z" } }]
    expect(shopContactValues({ ...none, customers: later, carts: [cart()] }).source).toBe("checkout")
    expect(shopContactValues({ ...none, carts: [cart()] }, { source: "account" }).source).toBe("account")
  })
})

describe("isShopContact", () => {
  it("ignores an address with nothing behind it", () => {
    expect(isShopContact({ ...none, customers: [{ created_at: "2026-12-05T00:00:00Z", has_account: false }] })).toBe(
      false,
    )
    expect(isShopContact({ ...none, carts: [cart()] })).toBe(true)
  })
})
