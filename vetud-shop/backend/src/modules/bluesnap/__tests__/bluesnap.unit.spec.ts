import BlueSnapProvider from "../service"
import {
  blueSnapOpenTo,
  getBlueSnapPublicConfig,
  getBlueSnapSettings,
  type BlueSnapSettings,
} from "../../../lib/bluesnap-config"
import { blueSnapCheckoutData } from "../../../workflows/prepare-bluesnap-session"
import { validateBlueSnapCart } from "../../../lib/bluesnap-cart"
import { paymentNotice } from "../../../lib/payment-notice"
import { customerPaymentSummary } from "../../../lib/customer-payment-summary"
import { hasUnrefundedBlueSnapCapture } from "../../../api/bluesnap-cancel-guard"

const settings: BlueSnapSettings = {
  username: "api-user",
  password: "api-password",
  sandbox: true,
  currencies: ["usd", "eur"],
  capture: "manual",
  walletsEnabled: true,
  threeDSecure: false,
  softDescriptor: "VETUD",
  displayName: "VETUD Peptides",
  merchantCountry: "US",
  testEmails: [],
}
const context = { idempotency_key: "payses_test" }
const billing = {
  email: "shopper@example.com",
  first_name: "Ada",
  last_name: "Lovelace",
  address_1: "1 Main St",
  city: "Austin",
  province: "tx",
  postal_code: "73301",
  country_code: "us",
}
const token = { pf_token: "pfToken_abc12345", payment_method: "card", card_brand: "VISA", card_last4: "1111" }

type Call = { url: string; method: string; body?: Record<string, unknown>; auth: string }
function mockFetch(...responses: Response[]) {
  const calls: Call[] = []
  jest.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    calls.push({
      url: String(url),
      method: String(init?.method),
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
      auth: String((init?.headers as Record<string, string>)?.Authorization),
    })
    const next = responses.shift()
    if (!next) throw new Error("unexpected fetch")
    return next
  })
  return calls
}
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } })

async function session(provider: BlueSnapProvider, data: Record<string, unknown> = { ...token, billing }) {
  const { data: sessionData } = await provider.initiatePayment({ amount: 125.5, currency_code: "usd", context, data })
  return sessionData!
}

describe("BlueSnap provider", () => {
  afterEach(() => jest.restoreAllMocks())

  it("is off by default, defaults to the sandbox and never exposes credentials", () => {
    expect(getBlueSnapSettings({})).toBeNull()
    expect(() => getBlueSnapSettings({ BLUESNAP_ENABLED: "true" })).toThrow("BLUESNAP_API_USERNAME")
    const env = { BLUESNAP_ENABLED: "true", BLUESNAP_API_USERNAME: "u", BLUESNAP_API_PASSWORD: "p" }
    expect(getBlueSnapSettings(env)).toMatchObject({ sandbox: true, currencies: ["usd"], capture: "manual" })
    expect(() => getBlueSnapSettings({ ...env, BLUESNAP_ENVIRONMENT: "prod" })).toThrow("sandbox or live")
    expect(() => getBlueSnapSettings({ ...env, BLUESNAP_CURRENCIES: "usd,euro" })).toThrow("3-letter")
    const visible = JSON.stringify(getBlueSnapPublicConfig(env))
    expect(visible).not.toContain('"u"')
    expect(visible).not.toContain('"p"')
  })

  it("can be limited to test checkouts without showing the list", () => {
    const env = {
      BLUESNAP_ENABLED: "true",
      BLUESNAP_API_USERNAME: "u",
      BLUESNAP_API_PASSWORD: "p",
      BLUESNAP_TEST_EMAILS: " Tester@Example.com, ,qa@example.com",
    }
    const limited = getBlueSnapSettings(env)!
    expect(limited.testEmails).toEqual(["tester@example.com", "qa@example.com"])
    expect(blueSnapOpenTo(limited, "TESTER@example.com ")).toBe(true)
    expect(blueSnapOpenTo(limited, "shopper@example.com")).toBe(false)
    expect(blueSnapOpenTo(limited, null)).toBe(false)
    expect(blueSnapOpenTo(getBlueSnapSettings({ ...env, BLUESNAP_TEST_EMAILS: "" })!, "anyone@example.com")).toBe(true)
    // Site-wide (no checkout email) it reads as off, so no card logos show to everyone.
    expect(getBlueSnapPublicConfig(env)).toMatchObject({ enabled: false, testers_only: true })
    expect(getBlueSnapPublicConfig(env, "qa@example.com")).toMatchObject({ enabled: true, testers_only: true })
    expect(JSON.stringify(getBlueSnapPublicConfig(env, "qa@example.com"))).not.toContain("tester@")
  })

  it("refuses currencies it isn't set up for and bad amounts", async () => {
    const provider = new BlueSnapProvider({}, settings)
    await expect(provider.initiatePayment({ amount: 10, currency_code: "gbp", context })).rejects.toThrow("GBP")
    for (const amount of [0, -1, 1.001, NaN]) {
      await expect(provider.initiatePayment({ amount, currency_code: "usd", context })).rejects.toThrow()
    }
  })

  it("authorizes the signed amount with the token and the checkout's billing address", async () => {
    const provider = new BlueSnapProvider({}, settings)
    const data = await session(provider)
    expect(data).not.toHaveProperty("billing")
    const calls = mockFetch(
      json(200, {
        transactionId: "1012345",
        processingInfo: { processingStatus: "success" },
        creditCard: { cardLastFourDigits: "1111", cardType: "VISA" },
      }),
    )
    const result = await provider.authorizePayment({ data, context })
    expect(result.status).toBe("authorized")
    expect(calls).toHaveLength(1)
    expect(calls[0].url).toBe("https://sandbox.bluesnap.com/services/2/transactions")
    expect(calls[0].auth).toBe(`Basic ${Buffer.from("api-user:api-password").toString("base64")}`)
    expect(calls[0].body).toMatchObject({
      cardTransactionType: "AUTH_ONLY",
      amount: 125.5,
      currency: "USD",
      pfToken: "pfToken_abc12345",
      merchantTransactionId: "payses_test",
      softDescriptor: "VETUD",
      cardHolderInfo: { firstName: "Ada", lastName: "Lovelace", country: "us", state: "TX", zip: "73301" },
    })
    // Authorizing again (e.g. a retried request) never charges twice.
    await expect(provider.authorizePayment({ data: result.data, context })).resolves.toMatchObject({
      status: "authorized",
    })
    expect(calls).toHaveLength(1)
  })

  it("charges straight away with automatic capture and sends no billing for wallets", async () => {
    const provider = new BlueSnapProvider({}, { ...settings, capture: "automatic" })
    const data = await session(provider, { pf_token: "pfToken_wallet99", payment_method: "wallet", billing })
    const calls = mockFetch(json(200, { transactionId: "7", processingInfo: { processingStatus: "SUCCESS" } }))
    await expect(provider.authorizePayment({ data, context })).resolves.toMatchObject({ status: "captured" })
    expect(calls[0].body).toMatchObject({ cardTransactionType: "AUTH_CAPTURE" })
    expect(calls[0].body).not.toHaveProperty("cardHolderInfo")
  })

  it("rejects a tampered amount and a session from another checkout", async () => {
    const provider = new BlueSnapProvider({}, settings)
    const data = await session(provider)
    const state = JSON.parse(String(data.bluesnap_state))
    const tampered = { ...data, bluesnap_state: JSON.stringify({ ...state, amount: 1 }) }
    await expect(provider.authorizePayment({ data: tampered, context })).rejects.toThrow("Payment details changed")
    await expect(provider.authorizePayment({ data, context: { idempotency_key: "payses_other" } })).rejects.toThrow(
      "does not match",
    )
  })

  it("reports a decline as a decline and a timeout as an unknown result", async () => {
    const provider = new BlueSnapProvider({}, settings)
    const data = await session(provider)
    mockFetch(json(400, { message: [{ errorName: "INSUFFICIENT_FUNDS", code: "14002", description: "x" }] }))
    await expect(provider.authorizePayment({ data, context })).rejects.toThrow("declined")
    jest.restoreAllMocks()
    mockFetch(json(503, { message: [{ errorName: "SYSTEM_TECHNICAL_ERROR", code: "10000" }] }))
    await expect(provider.authorizePayment({ data, context })).rejects.toThrow("could not be confirmed")
    jest.restoreAllMocks()
    mockFetch(json(403, { message: [{ errorName: "USER_NOT_AUTHORIZED" }] }))
    await expect(provider.authorizePayment({ data, context })).rejects.toThrow("unavailable")
  })

  it("captures, refunds within the payment and voids only uncaptured holds", async () => {
    const captures = { retrieve: jest.fn(async () => ({ amount: 125.5 })) }
    const provider = new BlueSnapProvider({ captureService: captures }, settings)
    const data = await session(provider)
    const calls = mockFetch(
      json(200, { transactionId: "55", processingInfo: { processingStatus: "success" } }),
      json(200, { transactionId: "55" }),
      json(200, { refundTransactionId: 9, refundStatus: "SUCCESS" }),
    )
    const authorized = await provider.authorizePayment({ data, context })
    const captured = await provider.capturePayment({ data: authorized.data, context: { idempotency_key: "capt_1" } })
    expect(calls[1]).toMatchObject({ method: "PUT", body: { cardTransactionType: "CAPTURE", transactionId: "55" } })
    const refunded = await provider.refundPayment({ data: captured.data, amount: 25.5 })
    expect(calls[2].url).toBe("https://sandbox.bluesnap.com/services/2/transactions/refund/55")
    expect(calls[2].body).toMatchObject({ amount: 25.5 })
    await expect(provider.refundPayment({ data: refunded.data, amount: 100.01 })).rejects.toThrow("exceed")
    await expect(provider.cancelPayment({ data: captured.data })).rejects.toThrow("Refund it instead")
    await expect(provider.getPaymentStatus({ data: captured.data })).resolves.toMatchObject({ status: "captured" })
  })

  it("tells the owner when BlueSnap refuses or doesn't confirm a refund", async () => {
    const captures = { retrieve: jest.fn(async () => ({ amount: 125.5 })) }
    const provider = new BlueSnapProvider({ captureService: captures }, settings)
    const data = await session(provider)
    mockFetch(
      json(200, { transactionId: "57", processingInfo: { processingStatus: "success" } }),
      json(200, { transactionId: "57" }),
      json(400, { message: [{ errorName: "INSUFFICIENT_FUNDS_FOR_REFUND", code: "14008" }] }),
      json(503, { message: [{ errorName: "SYSTEM_TECHNICAL_ERROR" }] }),
    )
    const authorized = await provider.authorizePayment({ data, context })
    const captured = await provider.capturePayment({ data: authorized.data, context: { idempotency_key: "capt_3" } })
    await expect(provider.refundPayment({ data: captured.data, amount: 10 })).rejects.toThrow(
      "BlueSnap refused the refund (INSUFFICIENT_FUNDS_FOR_REFUND). Your BlueSnap balance",
    )
    await expect(provider.refundPayment({ data: captured.data, amount: 10 })).rejects.toThrow(
      "BlueSnap didn't confirm the refund",
    )
  })

  it("asks for the refund before a captured order is canceled", () => {
    const card = (captured: number, refunded: number[]) => ({
      provider_id: "pp_bluesnap_card",
      captures: captured ? [{ amount: captured }] : [],
      refunds: refunded.map((amount) => ({ amount })),
    })
    expect(hasUnrefundedBlueSnapCapture([card(0, [])])).toBe(false)
    expect(hasUnrefundedBlueSnapCapture([card(64.15, [])])).toBe(true)
    expect(hasUnrefundedBlueSnapCapture([card(64.15, [10])])).toBe(true)
    expect(hasUnrefundedBlueSnapCapture([card(64.15, [54.15, 10])])).toBe(false)
    expect(hasUnrefundedBlueSnapCapture([{ ...card(64.15, []), provider_id: "pp_system_default" }])).toBe(false)
  })

  it("refuses a partial capture", async () => {
    const provider = new BlueSnapProvider({ captureService: { retrieve: async () => ({ amount: 50 }) } }, settings)
    const data = await session(provider)
    mockFetch(json(200, { transactionId: "56", processingInfo: { processingStatus: "success" } }))
    const authorized = await provider.authorizePayment({ data, context })
    await expect(
      provider.capturePayment({ data: authorized.data, context: { idempotency_key: "capt_2" } }),
    ).rejects.toThrow("full card authorization")
  })

  it("accepts only the token fields from the browser", () => {
    expect(blueSnapCheckoutData({})).toEqual({})
    expect(blueSnapCheckoutData(token)).toEqual(token)
    expect(() => blueSnapCheckoutData({ ...token, amount: 1 })).toThrow("Only a secure card token")
    expect(() => blueSnapCheckoutData({ ...token, billing })).toThrow("Only a secure card token")
    expect(() => blueSnapCheckoutData({ pf_token: "x", payment_method: "card" })).toThrow("valid card token")
    expect(() => blueSnapCheckoutData({ ...token, card_brand: "V".repeat(201) })).toThrow("valid card token")
    // Real tokens look like a signed JWT: about 320 characters with dots, sometimes ending "._".
    const realistic = { ...token, pf_token: `eyJhbGciOiJ${"a".repeat(280)}.HXhI._` }
    expect(blueSnapCheckoutData(realistic)).toEqual(realistic)
    expect(() => blueSnapCheckoutData({ ...token, pf_token: "abc def ghi" })).toThrow("valid card token")
  })

  it("blocks an order whose cart changed after the card session was made", async () => {
    const provider = new BlueSnapProvider({}, settings)
    const data = await session(provider)
    const cart = {
      total: 125.5,
      currency_code: "usd",
      email: billing.email,
      shipping_address: { ...billing },
      payment_collection: {
        payment_sessions: [{ id: "payses_test", provider_id: "pp_bluesnap_card", amount: 125.5, currency_code: "usd", data }],
      },
    }
    expect(() => validateBlueSnapCart(cart)).not.toThrow()
    expect(() => validateBlueSnapCart({ ...cart, total: 130 })).toThrow("changed")
    expect(() => validateBlueSnapCart({ ...cart, email: "other@example.com" })).toThrow("changed")
  })

  it("tells the shopper and the owner what happens next", () => {
    const authorized = paymentNotice([{ payments: [{ provider_id: "pp_bluesnap_card", captured_at: null }] }])
    expect(authorized.payment_summary).toContain("authorized")
    expect(authorized.admin_payment_action).toContain("capture")
    expect(
      paymentNotice([{ payments: [{ provider_id: "pp_bluesnap_card", captured_at: new Date() }] }]).payment_summary,
    ).toContain("confirmed")
    const reference = { id: "pay_1", provider_id: "pp_bluesnap_card" }
    const row = { ...reference, amount: 10, currency_code: "usd" }
    expect(customerPaymentSummary([reference], [row])).toEqual({ method: "card" })
    expect(customerPaymentSummary([reference], [{ ...row, canceled_at: new Date() }])).toEqual({
      method: "card",
      review: "canceled",
    })
  })
})
