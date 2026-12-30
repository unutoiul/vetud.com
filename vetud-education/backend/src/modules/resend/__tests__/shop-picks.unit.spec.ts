import type { Logger } from "@medusajs/framework/types"
import { Resend } from "resend"
import ResendNotificationProviderService from "../service"
import { RESEND_TEMPLATE_IDS } from "../template-ids"
import { buildEmail, EmailTemplates } from "../templates"

jest.mock("resend", () => ({ Resend: jest.fn() }))

describe("the shop's best-known peptides email", () => {
  const send = jest.fn().mockResolvedValue({ data: { id: "email_picks" }, error: null })
  const secret = process.env.JWT_SECRET

  beforeEach(() => {
    process.env.JWT_SECRET = "test-secret"
    jest.mocked(Resend).mockImplementation(() => ({ emails: { send } }) as unknown as Resend)
  })
  afterAll(() => {
    if (secret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = secret
  })

  it("carries a working unsubscribe link in the email and for the mail app's own button", async () => {
    const provider = new ResendNotificationProviderService(
      { logger: { error: jest.fn() } as unknown as Logger },
      { api_key: "test", from: "VETUD <contact@example.com>" },
    )
    await provider.send({
      to: "reader+book@example.com",
      channel: "email",
      template: EmailTemplates.SHOP_PICKS,
      data: { locale: "en" },
      provider_data: { idempotency_key: "shop-picks:reader+book@example.com" },
    })
    const [message, options] = send.mock.calls[0]
    const link = message.template.variables.UNSUBSCRIBE_URL
    expect(message.template.id).toBe(RESEND_TEMPLATE_IDS[EmailTemplates.SHOP_PICKS])
    expect(new URL(link).searchParams.get("email")).toBe("reader+book@example.com")
    expect(new URL(link).searchParams.get("token")).toBeTruthy()
    expect(message.headers).toEqual({ "List-Unsubscribe": `<${link}>` })
    expect(options).toEqual({ idempotencyKey: "shop-picks:reader+book@example.com" })
  })

  it("is the only email sent as advertising", () => {
    const data = { buy_url: "https://example.com", reset_url: "https://example.com", code: "123456" }
    for (const template of [EmailTemplates.BOOK_OFFER, EmailTemplates.PASSWORD_RESET, EmailTemplates.SIGN_IN_CODE]) {
      const email = buildEmail(template, data, "reader@example.com")
      expect(email?.variables.UNSUBSCRIBE_URL).toBeTruthy()
      expect(email?.headers).toBeUndefined()
    }
  })
})
