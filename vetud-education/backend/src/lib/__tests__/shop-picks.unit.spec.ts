import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { BOOK_CONTACT_MODULE } from "../../modules/book-contact"
import { EmailTemplates } from "../../modules/resend/templates"
import { addShopSubscriber } from "../resend-contacts"
import { sendShopPicks } from "../shop-picks"

const mark = jest.fn()
jest.mock("../resend-contacts", () => ({ addShopSubscriber: jest.fn() }))
jest.mock("../../workflows/shop-picks-email", () => ({
  markShopEmailWorkflow: () => ({ run: ({ input }: { input: unknown }) => mark(input) }),
}))

const agreed = {
  email: "reader@example.com",
  locale: "en",
  site: "education",
  country: null,
  shop_email_agreed_at: new Date("2026-12-30T10:00:00Z"),
  shop_email_sent_at: null as Date | null,
  shop_email_stopped_at: null as Date | null,
}

describe("sendShopPicks", () => {
  const createNotifications = jest.fn()
  const warn = jest.fn()
  const key = process.env.RESEND_API_KEY
  const container = (row?: Partial<Record<keyof typeof agreed, unknown>>) =>
    ({
      resolve: (name: string) =>
        ({
          [BOOK_CONTACT_MODULE]: { listBookContacts: async () => (row ? [row] : []) },
          [Modules.NOTIFICATION]: { createNotifications },
          [ContainerRegistrationKeys.LOGGER]: { warn },
        })[name],
    }) as unknown as MedusaContainer

  beforeEach(() => {
    jest.resetAllMocks()
    process.env.RESEND_API_KEY = "test"
    jest.mocked(addShopSubscriber).mockResolvedValue(true)
  })
  afterAll(() => {
    if (key === undefined) delete process.env.RESEND_API_KEY
    else process.env.RESEND_API_KEY = key
  })

  it("sends it once to someone who ticked the box, and notes it", async () => {
    expect(await sendShopPicks(container(agreed), " Reader@Example.com ")).toBe(true)
    expect(createNotifications).toHaveBeenCalledTimes(1)
    expect(createNotifications.mock.calls[0][0]).toMatchObject({
      to: "reader@example.com",
      template: EmailTemplates.SHOP_PICKS,
      provider_data: { idempotency_key: "shop-picks:reader@example.com" },
    })
    // Medusa can't record a retry under a key that failed before (see lib/shop-picks.ts).
    expect(createNotifications.mock.calls[0][0]).not.toHaveProperty("idempotency_key")
    expect(mark).toHaveBeenCalledWith({ email: "reader@example.com", event: "sent" })
  })

  it.each([
    ["didn't tick the box", { ...agreed, shop_email_agreed_at: null }],
    ["already got it", { ...agreed, shop_email_sent_at: new Date() }],
    ["unsubscribed on vetud.com", { ...agreed, shop_email_stopped_at: new Date() }],
    ["isn't on record", undefined],
  ])("sends nothing to someone who %s", async (_, row) => {
    expect(await sendShopPicks(container(row), agreed.email)).toBe(false)
    expect(addShopSubscriber).not.toHaveBeenCalled()
    expect(createNotifications).not.toHaveBeenCalled()
    expect(mark).not.toHaveBeenCalled()
  })

  it("sends nothing to someone who unsubscribed in Resend, and stops trying", async () => {
    jest.mocked(addShopSubscriber).mockResolvedValue(false)
    expect(await sendShopPicks(container(agreed), agreed.email)).toBe(false)
    expect(createNotifications).not.toHaveBeenCalled()
    expect(mark).toHaveBeenCalledWith({ email: agreed.email, event: "stopped" })
  })

  it("leaves a failed send for the job to try again, without throwing", async () => {
    createNotifications.mockRejectedValue(new Error("Resend is down"))
    expect(await sendShopPicks(container(agreed), agreed.email)).toBe(false)
    expect(mark).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Resend is down"))
  })

  it("marks nobody without a Resend key", async () => {
    delete process.env.RESEND_API_KEY
    expect(await sendShopPicks(container(agreed), agreed.email)).toBe(false)
    expect(mark).not.toHaveBeenCalled()
  })
})
