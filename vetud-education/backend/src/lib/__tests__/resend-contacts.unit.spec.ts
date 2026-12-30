import type { MedusaContainer } from "@medusajs/framework/types"

type Props = Record<string, { type: "string"; value: string }>
const contacts = new Map<string, { properties: Props; unsubscribed: boolean; segments: string[] }>()
const calls: string[] = []

jest.mock("resend", () => ({
  Resend: jest.fn().mockImplementation(() => ({
    contacts: {
      get: async ({ email }: { email: string }) => {
        calls.push(`get ${email}`)
        const found = contacts.get(email)
        return found
          ? { data: { email, properties: found.properties, unsubscribed: found.unsubscribed }, error: null }
          : { data: null, error: { name: "not_found", message: "Contact not found" } }
      },
      create: async ({ email, properties, segments }: any) => {
        calls.push(`create ${email}`)
        const props: Props = {}
        for (const [key, value] of Object.entries(properties ?? {}))
          props[key] = { type: "string", value: String(value) }
        contacts.set(email, {
          properties: props,
          unsubscribed: false,
          segments: (segments ?? []).map((s: any) => s.id),
        })
        return { data: { id: "c1" }, error: null }
      },
      update: async ({ email, properties, unsubscribed }: any) => {
        calls.push(`update ${email} ${JSON.stringify(properties)}`)
        const found = contacts.get(email)
        if (!found) return { data: null, error: { name: "not_found", message: "Contact not found" } }
        for (const [key, value] of Object.entries(properties ?? {}))
          found.properties[key] = { type: "string", value: String(value) }
        if (unsubscribed !== undefined) found.unsubscribed = unsubscribed
        return { data: { id: "c1" }, error: null }
      },
      segments: {
        add: async ({ email, segmentId }: any) => {
          calls.push(`segment ${email} ${segmentId}`)
          const found = contacts.get(email)
          if (!found) return { data: null, error: { name: "not_found", message: "Contact not found" } }
          if (!found.segments.includes(segmentId)) found.segments.push(segmentId)
          return { data: { id: "c1" }, error: null }
        },
      },
    },
  })),
}))

import {
  addListContact,
  addShopSubscriber,
  RESEND_BOOK_BUYERS_SEGMENT_ID,
  RESEND_LIST_SEGMENT_ID,
  RESEND_SHOP_SEGMENT_ID,
  saveBookContact,
  saveBookContactQuietly,
  stopContact,
} from "../resend-contacts"

const value = (email: string, key: string) => contacts.get(email)?.properties[key]?.value

beforeEach(() => {
  contacts.clear()
  calls.length = 0
  process.env.RESEND_API_KEY = "re_test"
})

describe("saveBookContact", () => {
  it("creates a new contact with book_purchased false, its source and no segment", async () => {
    await saveBookContact("reader@example.com", { purchased: false, locale: "en", site: "education", country: "GB" })
    expect(contacts.get("reader@example.com")).toEqual({
      properties: {
        source: { type: "string", value: "vetud.com book" },
        book_purchased: { type: "string", value: "false" },
        language: { type: "string", value: "en" },
        country: { type: "string", value: "GB" },
      },
      unsubscribed: false,
      segments: [],
    })
  })

  it("marks the shop's visitors with the shop source", async () => {
    await saveBookContact("shopper@example.com", { purchased: false, site: "shop" })
    expect(value("shopper@example.com", "source")).toBe("VETUD shop book")
  })

  it("turns false into true after the payment, and never back", async () => {
    await saveBookContact("buyer@example.com", { purchased: false, site: "education" })
    await saveBookContact("buyer@example.com", { purchased: true })
    expect(value("buyer@example.com", "book_purchased")).toBe("true")
    await saveBookContact("buyer@example.com", { purchased: false })
    expect(value("buyer@example.com", "book_purchased")).toBe("true")
  })

  it("only adds the flag to an existing contact, keeping its source and unsubscribe choice", async () => {
    contacts.set("member@example.com", {
      properties: { source: { type: "string", value: "vetud.com email list" } },
      unsubscribed: true,
      segments: ["list"],
    })
    await saveBookContact("member@example.com", { purchased: false, site: "education", locale: "fr" })
    expect(contacts.get("member@example.com")).toEqual({
      properties: {
        source: { type: "string", value: "vetud.com email list" },
        book_purchased: { type: "string", value: "false" },
      },
      unsubscribed: true,
      segments: ["list"],
    })
    expect(calls.some((call) => call.startsWith("create"))).toBe(false)
  })

  it("makes no update when the flag is already right", async () => {
    await saveBookContact("again@example.com", { purchased: false })
    calls.length = 0
    await saveBookContact("again@example.com", { purchased: false })
    expect(calls).toEqual(["get again@example.com"])
  })

  it("does nothing without a Resend key", async () => {
    delete process.env.RESEND_API_KEY
    // The client is cached once made, so this checks the guard on a fresh module.
    let fresh: { saveBookContact: typeof saveBookContact } | undefined
    jest.isolateModules(() => {
      fresh = require("../resend-contacts")
    })
    expect(await fresh!.saveBookContact("nokey@example.com", { purchased: true })).toBe(false)
    expect(contacts.has("nokey@example.com")).toBe(false)
  })
})

describe("saveBookContactQuietly", () => {
  it("logs a failure instead of throwing", async () => {
    const warn = jest.fn()
    const scope = { resolve: () => ({ warn }) } as unknown as MedusaContainer
    const resend = jest.requireMock("resend")
    const client = resend.Resend.mock.results[0].value
    const original = client.contacts.get
    client.contacts.get = async () => ({ data: null, error: { name: "application_error", message: "down" } })
    await expect(saveBookContactQuietly(scope, "fail@example.com", { purchased: true })).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Book contact for fail@example.com"))
    client.contacts.get = original
  })
})

describe("the book buyers' segment", () => {
  it("takes a new buyer straight away, and nobody who hasn't paid", async () => {
    await saveBookContact("buyer@example.com", { purchased: true, site: "education" })
    expect(contacts.get("buyer@example.com")?.segments).toEqual([RESEND_BOOK_BUYERS_SEGMENT_ID])
    await saveBookContact("reader@example.com", { purchased: false, site: "education" })
    await saveBookContact("reader@example.com", { purchased: false, site: "education" })
    expect(contacts.get("reader@example.com")?.segments).toEqual([])
  })

  it("adds an existing contact once and keeps its other segments", async () => {
    contacts.set("old@example.com", {
      properties: { source: { type: "string", value: "VETUD shop pop-up" } },
      unsubscribed: false,
      segments: ["shop"],
    })
    await saveBookContact("old@example.com", { purchased: true, site: "education" })
    await saveBookContact("old@example.com", { purchased: true, site: "education" })
    expect(contacts.get("old@example.com")?.segments).toEqual(["shop", RESEND_BOOK_BUYERS_SEGMENT_ID])
    expect(value("old@example.com", "book_purchased")).toBe("true")
    expect(value("old@example.com", "source")).toBe("VETUD shop pop-up")
  })
})

describe("addListContact", () => {
  it("adds a new subscriber with the list's source and segment", async () => {
    await addListContact("sub@example.com", "en", { resubscribe: true })
    expect(value("sub@example.com", "source")).toBe("vetud.com email list")
    expect(contacts.get("sub@example.com")?.segments).toEqual([RESEND_LIST_SEGMENT_ID])
  })

  it("keeps the source of someone who came through the book first", async () => {
    await saveBookContact("buyer@example.com", { purchased: true, site: "education" })
    await addListContact("buyer@example.com", "fr")
    expect(value("buyer@example.com", "source")).toBe("vetud.com book")
    expect(value("buyer@example.com", "language")).toBe("fr")
    expect(contacts.get("buyer@example.com")?.segments).toEqual([RESEND_BOOK_BUYERS_SEGMENT_ID, RESEND_LIST_SEGMENT_ID])
  })
})

describe("people who agreed to the shop's emails on the book form", () => {
  it("join the shop's subscribers and keep what is known about them", async () => {
    await saveBookContact("shop@example.com", { purchased: true, site: "education" })
    expect(await addShopSubscriber("shop@example.com", { site: "education" })).toBe(true)
    expect(contacts.get("shop@example.com")?.segments).toEqual([RESEND_BOOK_BUYERS_SEGMENT_ID, RESEND_SHOP_SEGMENT_ID])
    expect(value("shop@example.com", "book_purchased")).toBe("true")
  })

  it("are added to Resend first when it doesn't know them yet", async () => {
    expect(await addShopSubscriber("fresh@example.com", { site: "education", locale: "en" })).toBe(true)
    expect(contacts.get("fresh@example.com")?.segments).toEqual([RESEND_SHOP_SEGMENT_ID])
    expect(value("fresh@example.com", "book_purchased")).toBe("false")
  })

  it("stay out once they have unsubscribed", async () => {
    await saveBookContact("gone@example.com", { purchased: false, site: "education" })
    await stopContact("gone@example.com")
    expect(await addShopSubscriber("gone@example.com", { site: "education" })).toBe(false)
    expect(contacts.get("gone@example.com")).toMatchObject({ unsubscribed: true, segments: [] })
    await expect(stopContact("nobody@example.com")).resolves.toBe(true)
  })
})
