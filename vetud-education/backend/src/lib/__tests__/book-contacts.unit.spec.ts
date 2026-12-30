import { bookContactValues, type BookContactRow } from "../book-contacts"

const T0 = new Date("2026-12-10T10:00:00Z")
const T1 = new Date("2026-12-10T10:05:00Z")
const T2 = new Date("2026-12-10T10:09:00Z")

const row = (over: Partial<BookContactRow> = {}): BookContactRow => ({
  site: "education",
  locale: "en",
  country: null,
  purchased: false,
  purchased_at: null,
  stripe_session_id: null,
  amount: null,
  currency: null,
  requested_at: null,
  checkout_started_at: null,
  shop_email_agreed_at: null,
  ...over,
})

describe("bookContactValues", () => {
  it("starts a new address as not bought, with where it came from", () => {
    const values = bookContactValues(null, { step: "requested", at: T0, locale: "fr", site: "shop", country: "fr" })
    expect(values).toMatchObject({ site: "shop", locale: "fr", country: "FR", purchased: false, requested_at: T0 })
    expect(values.checkout_started_at).toBeNull()
  })

  it("defaults to vetud.com and English", () => {
    expect(bookContactValues(null, { step: "checkout", at: T0 })).toMatchObject({ site: "education", locale: "en" })
  })

  it("keeps the first request time and where they started", () => {
    const first = bookContactValues(null, { step: "requested", at: T0, locale: "de", site: "education" })
    const again = bookContactValues(first as BookContactRow, { step: "requested", at: T2, locale: "en", site: "shop" })
    expect(again).toMatchObject({ requested_at: T0, locale: "de", site: "education" })
  })

  it("keeps the latest checkout time", () => {
    const opened = bookContactValues(null, { step: "checkout", at: T1 })
    expect(bookContactValues(opened as BookContactRow, { step: "checkout", at: T2 }).checkout_started_at).toEqual(T2)
    expect(bookContactValues(opened as BookContactRow, { step: "checkout", at: T0 }).checkout_started_at).toEqual(T1)
  })

  it("marks the sale once, with the Stripe session and the amount", () => {
    const paid = bookContactValues(row({ requested_at: T0 }), {
      step: "paid",
      at: T2,
      sessionId: "cs_live_a",
      amount: 499,
      currency: "usd",
    })
    expect(paid).toMatchObject({
      purchased: true,
      purchased_at: T2,
      stripe_session_id: "cs_live_a",
      amount: 499,
      currency: "usd",
      requested_at: T0,
    })
  })

  it("never undoes a sale, and a second payment keeps the first", () => {
    const paid = bookContactValues(null, { step: "paid", at: T1, sessionId: "cs_live_a", amount: 499, currency: "usd" })
    const later = bookContactValues(paid as BookContactRow, { step: "checkout", at: T2 })
    expect(later).toMatchObject({ purchased: true, stripe_session_id: "cs_live_a", purchased_at: T1 })
    const twice = bookContactValues(paid as BookContactRow, { step: "paid", at: T2, sessionId: "cs_live_b", amount: 499 })
    expect(twice).toMatchObject({ purchased: true, stripe_session_id: "cs_live_a", purchased_at: T1 })
  })

  it("notes when they first agreed to the shop's emails, and only when they did", () => {
    expect(bookContactValues(null, { step: "requested", at: T0 }).shop_email_agreed_at).toBeNull()
    expect(bookContactValues(null, { step: "requested", at: T0, shopEmail: false }).shop_email_agreed_at).toBeNull()
    const agreed = bookContactValues(row({ requested_at: T0 }), { step: "checkout", at: T1, shopEmail: true })
    expect(agreed.shop_email_agreed_at).toEqual(T1)
    const paid = bookContactValues(agreed as BookContactRow, { step: "paid", at: T2 })
    expect(paid.shop_email_agreed_at).toEqual(T1)
  })

  it("fills in a missing country but never replaces one", () => {
    const noCountry = bookContactValues(null, { step: "requested", at: T0 })
    expect(bookContactValues(noCountry as BookContactRow, { step: "checkout", at: T1, country: "gb" }).country).toBe("GB")
    const gb = bookContactValues(null, { step: "requested", at: T0, country: "gb" })
    expect(bookContactValues(gb as BookContactRow, { step: "checkout", at: T1, country: "us" }).country).toBe("GB")
  })
})
