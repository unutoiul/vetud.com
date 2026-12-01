import type { MedusaContainer } from "@medusajs/framework/types"
import { MARKETING_EVENTS, marketingSubscribe, marketingUnsubscribe, trackBookStep } from "../marketing"

const KEYS = ["BREVO_API_KEY", "BREVO_LIST_ID", "KLAVIYO_PRIVATE_API_KEY", "KLAVIYO_LIST_ID"]
const warn = jest.fn()
const scope = { resolve: () => ({ warn }) } as unknown as MedusaContainer

type Call = { url: string; headers: Record<string, string>; body: any }
let calls: Call[]

beforeEach(() => {
  calls = []
  warn.mockReset()
  for (const key of KEYS) delete process.env[key]
  global.fetch = jest.fn(async (url: string, init: RequestInit) => {
    calls.push({ url, headers: init.headers as Record<string, string>, body: JSON.parse(String(init.body)) })
    return new Response(null, { status: url.includes("klaviyo") ? 202 : 201 })
  }) as unknown as typeof fetch
})

const both = () => {
  process.env.BREVO_API_KEY = "xkeysib-test"
  process.env.BREVO_LIST_ID = "7"
  process.env.KLAVIYO_PRIVATE_API_KEY = "pk_test"
  process.env.KLAVIYO_LIST_ID = "AbC123"
}

const bought = {
  email: "Reader@Example.com ",
  name: MARKETING_EVENTS.bookBought,
  properties: { language: "en" },
  value: { amount: 4.99, currency: "usd" },
  uniqueId: "cs_live_123",
}

describe("marketing", () => {
  it("sends nothing without keys", async () => {
    expect(await marketingSubscribe("a@example.com")).toEqual([])
    await trackBookStep(scope, "education", bought)
    expect(calls).toHaveLength(0)
  })

  it("never sends the shop's book steps", async () => {
    both()
    await trackBookStep(scope, "shop", bought)
    expect(calls).toHaveLength(0)
  })

  it("records a vetud.com purchase on both platforms", async () => {
    both()
    await trackBookStep(scope, undefined, bought)
    const brevoContact = calls.find((call) => call.url === "https://api.brevo.com/v3/contacts")!
    expect(brevoContact.body).toEqual({ email: "reader@example.com", updateEnabled: true })
    const brevoEvent = calls.find((call) => call.url === "https://api.brevo.com/v3/events")!
    expect(brevoEvent.body).toMatchObject({
      event_name: "bought_book",
      identifiers: { email_id: "reader@example.com" },
      event_properties: { language: "en", value: 4.99, currency: "usd" },
    })
    const klaviyo = calls.find((call) => call.url === "https://a.klaviyo.com/api/events")!
    expect(klaviyo.headers.authorization).toBe("Klaviyo-API-Key pk_test")
    expect(klaviyo.body.data.attributes).toMatchObject({
      value: 4.99,
      value_currency: "USD",
      unique_id: "cs_live_123",
      metric: { data: { type: "metric", attributes: { name: "Bought Book" } } },
      profile: { data: { type: "profile", attributes: { email: "reader@example.com" } } },
    })
    expect(warn).not.toHaveBeenCalled()
  })

  it("subscribes to the list, as an import when a confirmation date is given", async () => {
    both()
    await marketingSubscribe("a@example.com", { consentedAt: new Date("2026-11-20T10:00:00Z") })
    expect(calls.find((call) => call.url.includes("brevo"))!.body).toEqual({
      email: "a@example.com",
      updateEnabled: true,
      listIds: [7],
    })
    const job = calls.find((call) => call.url.endsWith("/profile-subscription-bulk-create-jobs"))!.body.data
    expect(job.relationships.list.data).toEqual({ type: "list", id: "AbC123" })
    expect(job.attributes.historical_import).toBe(true)
    expect(job.attributes.profiles.data[0].attributes.subscriptions.email.marketing).toEqual({
      consent: "SUBSCRIBED",
      consented_at: "2026-11-20T10:00:00.000Z",
    })
  })

  it("unsubscribes, and reports a platform's failure without throwing", async () => {
    both()
    global.fetch = jest.fn(async (url: string) =>
      new Response("nope", { status: url.includes("klaviyo") ? 500 : 201 }),
    ) as unknown as typeof fetch
    const failures = await marketingUnsubscribe("a@example.com")
    expect(failures).toHaveLength(1)
    expect(failures[0]).toMatch(/^Klaviyo: .*500/)
  })
})
