import { ordersPlacedHere, PAST_ADDRESS_LIMIT, pastAddresses, type PastOrderRow } from "../past-addresses"

const address = (street: string, extra = {}) => ({
  first_name: "Ana",
  last_name: "Lee",
  address_1: street,
  city: "London",
  postal_code: "SW6 3BX",
  country_code: "gb",
  phone: "+447700900123",
  ...extra,
})
const order = (id: string, day: string, street: string, extra: Partial<PastOrderRow> = {}): PastOrderRow => ({
  id: `order_${id}`,
  email: "ana@example.com",
  created_at: `2026-${day}T10:00:00.000Z`,
  cart: { id: `cart_${id}` },
  shipping_address: address(street),
  ...extra,
})

describe("past addresses", () => {
  it("lists each address once, the most recently used first", () => {
    const list = pastAddresses([
      order("1", "10-01", "1 Old Street"),
      order("2", "11-01", "2 New Road"),
      order("3", "12-01", " 1 old  street "),
    ])
    expect(list.map((entry) => entry.address_1)).toEqual(["1 old  street", "2 New Road"])
  })

  it("keeps the latest phone number for an address", () => {
    const list = pastAddresses([
      order("1", "10-01", "1 Old Street"),
      order("2", "11-01", "1 Old Street", { shipping_address: address("1 Old Street", { phone: "+447700900999" }) }),
    ])
    expect(list.map((entry) => entry.phone)).toEqual(["+447700900999"])
  })

  it("keeps people at the same street apart, skips orders without an address, and stops at the limit", () => {
    const sameStreet = [
      order("1", "10-01", "1 Old Street"),
      order("2", "10-02", "1 Old Street", { shipping_address: address("1 Old Street", { first_name: "Ben" }) }),
      order("3", "10-03", "", { shipping_address: null }),
    ]
    expect(pastAddresses(sameStreet).map((entry) => entry.first_name)).toEqual(["Ben", "Ana"])
    const many = Array.from({ length: 9 }, (_, index) => order(String(index), `10-1${index}`, `${index} Road`))
    expect(pastAddresses(many)).toHaveLength(PAST_ADDRESS_LIMIT)
  })

  it("returns only address fields, never ids or other order data", () => {
    const [entry] = pastAddresses([
      order("1", "10-01", "1 Old Street", {
        shipping_address: { ...address("1 Old Street"), id: "ordaddr_1", metadata: {} } as never,
      }),
    ])
    expect(Object.keys(entry).sort()).toEqual(
      ["address_1", "address_2", "city", "company", "country_code", "first_name", "last_name", "phone", "postal_code", "province"],
    )
  })

  describe("the browser that placed the order", () => {
    const now = new Date("2026-12-31T00:00:00.000Z")
    const placed = [{ order_id: "order_1", cart_id: "cart_1" }]
    const one = order("1", "10-01", "1 Old Street")

    it("gets its own orders, whatever the letter case of the email", () => {
      expect(ordersPlacedHere([one], placed, " ANA@example.com", now)).toEqual([one])
    })

    it("gets nothing for another email, another cart, an order with no cart, or an order over a year old", () => {
      expect(ordersPlacedHere([one], placed, "ben@example.com", now)).toEqual([])
      expect(ordersPlacedHere([one], [{ order_id: "order_1", cart_id: "cart_2" }], "ana@example.com", now)).toEqual([])
      expect(ordersPlacedHere([{ ...one, cart: null }], placed, "ana@example.com", now)).toEqual([])
      expect(ordersPlacedHere([{ ...one, email: null }], placed, "ana@example.com", now)).toEqual([])
      expect(ordersPlacedHere([one], placed, "ana@example.com", new Date("2027-12-31T00:00:00.000Z"))).toEqual([])
    })
  })
})
