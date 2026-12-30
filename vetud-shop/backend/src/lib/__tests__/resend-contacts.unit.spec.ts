type Contact = {
  properties: Record<string, { type: string; value: string }>
  unsubscribed: boolean
  segments: string[]
}
const contacts = new Map<string, Contact>()
const calls: string[] = []
const text = (properties: Record<string, string> = {}) =>
  Object.fromEntries(Object.entries(properties).map(([key, value]) => [key, { type: "string", value }]))
const missing = { data: null, error: { name: "not_found", message: "Contact not found" } }

jest.mock("resend", () => ({
  Resend: jest.fn().mockImplementation(() => ({
    contacts: {
      get: async ({ email }: { email: string }) => {
        const found = contacts.get(email)
        return found ? { data: { email, ...found }, error: null } : missing
      },
      create: async ({ email, properties, segments }: any) => {
        calls.push("create")
        contacts.set(email, {
          properties: text(properties),
          unsubscribed: false,
          segments: (segments ?? []).map((segment: any) => segment.id),
        })
        return { data: { id: "c1" }, error: null }
      },
      update: async ({ email, properties, unsubscribed }: any) => {
        calls.push("update")
        const found = contacts.get(email)
        if (!found) return missing
        Object.assign(found.properties, text(properties))
        if (unsubscribed !== undefined) found.unsubscribed = unsubscribed
        return { data: { id: "c1" }, error: null }
      },
      segments: {
        add: async ({ email, segmentId }: any) => {
          const found = contacts.get(email)
          if (found && !found.segments.includes(segmentId)) found.segments.push(segmentId)
          return { data: { id: "c1" }, error: null }
        },
      },
    },
  })),
}))

import { addShopContact, CONTACT_SOURCES, RESEND_SHOP_SEGMENT_ID, saveShopStatus } from "../resend-contacts"

const values = (email: string) =>
  Object.fromEntries(Object.entries(contacts.get(email)?.properties ?? {}).map(([key, { value }]) => [key, value]))

beforeEach(() => {
  contacts.clear()
  calls.length = 0
  process.env.RESEND_API_KEY = "re_test"
})

describe("saveShopStatus", () => {
  it("creates a shopper who isn't in Resend, outside the subscribers' segment", async () => {
    await saveShopStatus("new@example.com", { status: "started", source: CONTACT_SOURCES.shopCheckout, country: "us" })
    expect(values("new@example.com")).toEqual({
      shop_status: "started",
      source: "VETUD shop checkout",
      country: "US",
    })
    expect(contacts.get("new@example.com")?.segments).toEqual([])
  })

  it("moves an existing contact on, keeping its source, book answer, segments and unsubscribe choice", async () => {
    contacts.set("reader@example.com", {
      properties: text({ source: "vetud.com book", book_purchased: "true", shop_status: "started" }),
      unsubscribed: true,
      segments: ["book"],
    })
    await saveShopStatus("reader@example.com", { status: "paid", source: CONTACT_SOURCES.shopCheckout, country: "GB" })
    expect(values("reader@example.com")).toEqual({
      source: "vetud.com book",
      book_purchased: "true",
      shop_status: "paid",
      country: "GB",
    })
    expect(contacts.get("reader@example.com")).toMatchObject({ unsubscribed: true, segments: ["book"] })
    expect(calls).toEqual(["update"])
  })

  it("writes nothing when Resend is already right", async () => {
    await saveShopStatus("same@example.com", { status: "paid", source: CONTACT_SOURCES.shopCheckout, country: "US" })
    calls.length = 0
    await saveShopStatus("same@example.com", { status: "paid", source: CONTACT_SOURCES.shopCheckout, country: "US" })
    expect(calls).toEqual([])
  })
})

describe("addShopContact", () => {
  it("adds a new subscriber with the source and the segment", async () => {
    await addShopContact("sub@example.com", CONTACT_SOURCES.shopPopup, { country: "de", resubscribe: true })
    expect(values("sub@example.com")).toEqual({ source: "VETUD shop pop-up", country: "DE" })
    expect(contacts.get("sub@example.com")?.segments).toEqual([RESEND_SHOP_SEGMENT_ID])
  })

  it("keeps the first source, and an unsubscribe unless they just signed up again", async () => {
    contacts.set("reader@example.com", {
      properties: text({ source: "vetud.com book" }),
      unsubscribed: true,
      segments: [],
    })
    await addShopContact("reader@example.com", CONTACT_SOURCES.shopPopup)
    expect(values("reader@example.com").source).toBe("vetud.com book")
    expect(contacts.get("reader@example.com")).toMatchObject({ unsubscribed: true, segments: [RESEND_SHOP_SEGMENT_ID] })
    await addShopContact("reader@example.com", CONTACT_SOURCES.shopPopup, { resubscribe: true })
    expect(contacts.get("reader@example.com")?.unsubscribed).toBe(false)
  })
})
