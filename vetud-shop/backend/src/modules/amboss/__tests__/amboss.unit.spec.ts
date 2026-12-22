import { createHmac } from "node:crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { processPaymentWorkflow } from "@medusajs/medusa/core-flows"
import AmbossProvider from "../service"
import { ambossWebhookGuard } from "../../../api/amboss-guards"
import { createAmbossClient } from "../../../lib/amboss-client"
import { AMBOSS_PROVIDER, AMBOSS_WEBHOOK_PROVIDER, ambossAllowedFor, getAmbossConfig } from "../../../lib/amboss-config"
import { priceInAsset, readAmboss, sealAmboss, toMinorUnits, usdValue } from "../../../lib/amboss-state"
import type { AmbossWebhookInput } from "../../../lib/amboss-webhook"
import { guardAmbossFulfillment, reconcileAmboss } from "../../../workflows/amboss"
import { ambossCheckout } from "../../../workflows/amboss-checkout"
import { openBeslimnowInvoice } from "../../../workflows/beslimnow-amboss"
import { BESLIMNOW_MODULE } from "../../../modules/beslimnow"

jest.mock("@medusajs/medusa/core-flows", () => ({ processPaymentWorkflow: jest.fn() }))

// Test fixtures only: none of these is a real key, wallet or secret.
const env = {
  AMBOSS_ENABLED: "true",
  AMBOSS_API_KEY: "amb_test_unit_fixture",
  AMBOSS_WALLET_ID: "wal_unit",
  AMBOSS_WEBHOOK_SECRET: "whsec_unit_fixture",
  AMBOSS_SANDBOX_BEHAVIOR: "complete",
  AMBOSS_TEST_EMAILS: "tester@example.com",
  STOREFRONT_URL: "https://shop.example",
}
const SESSION = "payses_01UNIT"
const WALLET = env.AMBOSS_WALLET_ID
const ASSET = "asset_usdt_unit"
const stamp = "2026-12-21T10:00:00.000Z"

type Operation = (variables: Record<string, unknown>) => unknown

/** Amboss over a stubbed fetch: each GraphQL operation answers from `operations`. */
function ambossApi(operations: Record<string, Operation>) {
  const calls: { operation: string; variables: Record<string, unknown> }[] = []
  const fetchStub = jest.fn(async (_url: string | URL | Request, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as { query: string; variables: Record<string, unknown> }
    const operation = /(?:query|mutation)\s+(\w+)/.exec(body.query)?.[1] ?? ""
    calls.push({ operation, variables: body.variables })
    const answer = operations[operation]
    if (!answer) return new Response(JSON.stringify({ errors: [{ message: "unexpected" }] }), { status: 400 })
    return new Response(JSON.stringify({ data: answer(body.variables) }), {
      status: 200,
      headers: { "content-type": "application/json" },
    })
  })
  return { calls, fetch: fetchStub as unknown as typeof fetch }
}

const wallet = (asset: { precision?: number; symbol?: string } = {}, type = "SANDBOX", id = WALLET) => ({
  payment: {
    wallet: {
      find_one: {
        id,
        name: "Shop",
        asset_id: ASSET,
        environment_id: "env_unit",
        created_at: stamp,
        updated_at: stamp,
        balance: { balance: "0", received: "0", sent: "0" },
        asset: { id: ASSET, symbol: asset.symbol ?? "USDT", precision: asset.precision ?? 6, type: "TAPROOT_ASSET" },
        environment: { id: "env_unit", name: "Sandbox", type, wallet_count: 1, created_at: stamp, updated_at: stamp },
        nodes: [],
      },
    },
  },
})

type Asset = { symbol: string; precision: number }
const USDT: Asset = { symbol: "USDT", precision: 6 }
const BTC: Asset = { symbol: "BTC", precision: 8 }

function transaction(
  id: string,
  input: { amount?: string; idempotency_key?: string; wallet_id?: string },
  status = "PENDING",
  asset: Asset = USDT,
) {
  return {
    id,
    wallet_id: input.wallet_id ?? WALLET,
    idempotency_key: input.idempotency_key ?? "",
    direction: "RECEIVE",
    status,
    payment_request: "lnbcrt1unit",
    expires_at: new Date(Date.now() + 240_000).toISOString(),
    created_at: stamp,
    updated_at: stamp,
    amount: { id: "amt", display_amount: "12.5", full_amount: input.amount ?? "12500000" },
    asset: { id: ASSET, type: "TAPROOT_ASSET", ...asset },
    checkout: { id: `chk_${id}`, url: `https://ambosspay.com/checkout/chk_${id}` },
  }
}

function api(precision = 6) {
  let invoices = 0
  return ambossApi({
    GetWallet: () => wallet({ precision }),
    CreateReceiveTransaction: (variables) => {
      invoices += 1
      return {
        payment: {
          transaction: {
            create_receive: transaction(`tx_${invoices}`, variables.input as Record<string, string>),
          },
        },
      }
    },
    GetTransaction: (variables) => ({
      payment: { transaction: { find_one: transaction(String(variables.id), {}) } },
    }),
  })
}

/** A BTC wallet whose Amboss price moves: each price read answers the next of `prices`. */
function btcApi(prices: string[], walletId = WALLET) {
  let invoices = 0
  const price = () => (prices.length > 1 ? prices.shift()! : prices[0])
  return ambossApi({
    GetWallet: () => wallet(BTC, "SANDBOX", walletId),
    GetWalletPrice: () => ({
      payment: { wallet: { find_one: { id: walletId, asset: { id: ASSET, ...BTC, prices: { usd: price() } } } } },
    }),
    CreateReceiveTransaction: (variables) => {
      invoices += 1
      const input = variables.input as Record<string, string>
      return { payment: { transaction: { create_receive: transaction(`tx_${invoices}`, input, "PENDING", BTC) } } }
    },
    GetTransaction: (variables) => ({
      payment: { transaction: { find_one: transaction(String(variables.id), {}, "PENDING", BTC) } },
    }),
  })
}

function completed(overrides: { amount?: string; settle?: string; id?: string; transaction?: string } = {}) {
  const transactionId = overrides.transaction ?? "tx_1"
  const amount = (value: string) => ({ amount: value, asset_id: ASSET, asset_symbol: "USDT", precision: 6 })
  return {
    id: overrides.id ?? `payment.completed:${transactionId}`,
    event_type: "payment.completed",
    environment: "sandbox",
    environment_id: "env_unit",
    wallet_id: WALLET,
    node_id: null,
    data: {
      id: transactionId,
      direction: "receive",
      status: "completed",
      payment_details: { payment_hash: "hash", payment_type: "bolt11", payment_request: "lnbcrt1unit" },
      amount: amount(overrides.amount ?? "12500000"),
      fee: null,
      settle_amount: amount(overrides.settle ?? overrides.amount ?? "12500000"),
      exchange_rate: null,
      description: "Vetud Peptides order #7",
      settled_at: stamp,
      expires_at: null,
      metadata: { payment_session_id: SESSION, order_id: "order_1", amb_sandbox_behavior: "complete" },
    },
  }
}

/** A delivery as Amboss signs it: hex HMAC-SHA256 of `${timestamp}.${rawBody}` with the whsec_ secret. */
function delivery(event: unknown, options: { timestamp?: number; secret?: string; body?: string } = {}) {
  const body = options.body ?? JSON.stringify(event)
  const timestamp = options.timestamp ?? Math.floor(Date.now() / 1000)
  const signature = createHmac("sha256", options.secret ?? env.AMBOSS_WEBHOOK_SECRET)
    .update(`${timestamp}.${JSON.stringify(event)}`)
    .digest("hex")
  return {
    provider: AMBOSS_WEBHOOK_PROVIDER,
    payload: {
      rawData: Buffer.from(body),
      headers: {
        "x-webhook-signature": signature,
        "x-webhook-timestamp": String(timestamp),
        "x-webhook-event": "payment.completed",
      },
    },
  } satisfies AmbossWebhookInput
}

async function shop(network = api()) {
  const provider = new AmbossProvider({}, { ...getAmbossConfig(), fetch: network.fetch })
  const started = await provider.initiatePayment({
    amount: 12.5,
    currency_code: "usd",
    context: { idempotency_key: SESSION },
  })
  const session = {
    id: SESSION,
    provider_id: AMBOSS_PROVIDER,
    payment_collection_id: "paycol_1",
    amount: 12.5,
    currency_code: "usd",
    status: "pending",
    data: started.data as Record<string, unknown>,
  }
  let captured = false
  const payments = {
    retrievePaymentSession: jest.fn(async () => structuredClone(session)),
    updatePaymentSession: jest.fn(async (input: typeof session) => {
      session.data = input.data
      session.status = input.status
      return session
    }),
    listPayments: jest.fn(async () =>
      captured
        ? [
            {
              provider_id: AMBOSS_PROVIDER,
              amount: 12.5,
              currency_code: "usd",
              captured_at: new Date(),
              payment_session: { id: SESSION },
              captures: [{ amount: 12.5 }],
              refunds: [],
            },
          ]
        : [],
    ),
  }
  let tail = Promise.resolve()
  const locking = {
    execute: (_key: string, job: () => Promise<unknown>) => {
      const task = tail.then(job)
      tail = task.then(
        () => undefined,
        () => undefined,
      )
      return task
    },
  }
  const order = {
    id: "order_1",
    display_id: 7,
    status: "pending",
    email: "Tester@Example.com",
    total: 12.5,
    currency_code: "usd",
    shipping_address: { country_code: "US" },
  }
  const query = {
    graph: jest.fn(async ({ entity }: { entity: string }) =>
      entity === "order"
        ? {
            data: [
              {
                id: "order_1",
                payment_collections: [{ payment_sessions: [{ id: SESSION, provider_id: AMBOSS_PROVIDER }] }],
              },
            ],
          }
        : { data: [{ order }] },
    ),
  }
  const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn() }
  const container = {
    resolve: (name: string) => ({ payment: payments, locking, query, logger })[name],
  } as unknown as MedusaContainer
  const run = jest.fn(async () => {
    session.status = "authorized"
    captured = true
  })
  jest.mocked(processPaymentWorkflow).mockReturnValue({ run } as never)
  const client = createAmbossClient(getAmbossConfig(), network.fetch)
  const state = () => readAmboss(session.data, env.AMBOSS_WEBHOOK_SECRET)
  const token = state().redirect_token
  return { provider, session, payments, order, logger, container, run, client, network, state, token }
}

describe("Amboss payments", () => {
  let originalEnv: NodeJS.ProcessEnv
  beforeEach(() => {
    originalEnv = process.env
    process.env = { ...originalEnv, ...env }
  })
  afterEach(() => {
    process.env = originalEnv
    jest.clearAllMocks()
  })

  it("stays off by default and refuses an incomplete setup", () => {
    expect(getAmbossConfig({}).enabled).toBe(false)
    expect(() => getAmbossConfig({ ...env, AMBOSS_API_KEY: "sk_wrong" })).toThrow(/amb_test_/)
    expect(() => getAmbossConfig({ ...env, AMBOSS_WEBHOOK_SECRET: "" })).toThrow(/whsec_/)
    expect(() => getAmbossConfig({ ...env, AMBOSS_SANDBOX_BEHAVIOR: "" })).toThrow(/complete, fail or expire/)
    expect(() => getAmbossConfig({ ...env, AMBOSS_INVOICE_SECONDS: "5" })).toThrow(/60 to 86400/)
    expect(() => getAmbossConfig({ ...env, STOREFRONT_URL: "http://localhost:8000" })).toThrow(/https STOREFRONT_URL/)
    expect(getAmbossConfig({ ...env, AMBOSS_API_KEY: "amb_live_unit", AMBOSS_SANDBOX_BEHAVIOR: "" }).sandbox).toBe(
      false,
    )
  })

  it("offers Cash App · Bitcoin to US deliveries only", () => {
    const config = getAmbossConfig()
    expect(ambossAllowedFor(config, "tester@example.com", "US")).toBe(true)
    expect(ambossAllowedFor(config, "tester@example.com", "us")).toBe(true)
    for (const country of ["DE", "gb", "ca", "", null, undefined])
      expect(ambossAllowedFor(config, "tester@example.com", country)).toBe(false)
    expect(ambossAllowedFor(config, "someone@example.com", "US")).toBe(false)
  })

  it("prices in the asset's smallest unit as a string, rounding up, from the precision it is given", () => {
    expect(toMinorUnits(usdValue("12.5", "USD", {}), 6)).toBe("12500000")
    expect(toMinorUnits(usdValue("12.5", "USD", {}), 2)).toBe("1250")
    expect(toMinorUnits(usdValue("10", "EUR", { eur: 0.86 }), 6)).toBe("11627907")
    expect(toMinorUnits(usdValue("0.0000001", "USD", {}), 6)).toBe("1")
    expect(() => usdValue("10", "EUR", {})).toThrow(/EUR/)
  })

  it("reads the wallet's precision at runtime instead of assuming one", async () => {
    const six = await shop(api(6))
    expect(six.state()).toMatchObject({ amount_minor: "12500000", precision: 6, asset_id: ASSET, sandbox: true })
    const two = await shop(api(2))
    expect(two.state()).toMatchObject({ amount_minor: "1250", precision: 2 })
    expect(six.network.calls.map((call) => call.operation)).toEqual(["GetWallet"])
  })

  it("refuses a wallet from the other environment, or one Amboss can't price", async () => {
    const live = ambossApi({ GetWallet: () => wallet({}, "LIVE") })
    const unpriced = btcApi([""])
    for (const network of [live, unpriced]) {
      const provider = new AmbossProvider({}, { ...getAmbossConfig(), fetch: network.fetch })
      await expect(
        provider.initiatePayment({ amount: 10, currency_code: "usd", context: { idempotency_key: SESSION } }),
      ).rejects.toThrow(/environment|no price/)
    }
  })

  it("prices BTC at Amboss's own price, rounded up to the next sat", () => {
    expect(priceInAsset(usdValue("59.25", "USD", {}), { ...BTC, usd: "49115.67762526096" })).toBe("120634")
    expect(priceInAsset(usdValue("12.5", "USD", {}), { ...USDT, usd: "0.9991" })).toBe("12500000")
    expect(() => priceInAsset(usdValue("1", "USD", {}), { ...BTC, usd: "0" })).toThrow(/no price/)
    expect(() => priceInAsset(usdValue("1", "USD", {}), { ...BTC, usd: null })).toThrow(/no price/)
  })

  it("prices each BTC invoice as it opens, gives it 15 minutes, and settles against that invoice", async () => {
    // $50,000 when checkout starts, $40,000 by the time the shopper opens the invoice.
    const test = await shop(btcApi(["50000", "40000"]))
    expect(test.state()).toMatchObject({ asset_symbol: "BTC", precision: 8, amount_minor: "25000" })
    await ambossCheckout({ session_id: SESSION, token: test.token }, test.container, test.client)
    const created = test.network.calls.find((call) => call.operation === "CreateReceiveTransaction")!
    expect(created.variables.input).toMatchObject({ amount: "31250", expires_in_seconds: 900 })
    expect(test.state().invoices[0]).toMatchObject({ id: "tx_1", amount_minor: "31250" })

    // Paying the checkout-time amount on that invoice is not a match; its own amount is.
    await expect(
      reconcileAmboss(delivery(completed({ amount: "25000", id: "evt_old" })), test.container, test.client),
    ).resolves.toEqual({ state: "review" })
    expect(test.state()).toMatchObject({ settled: false, review: "mismatch" })
  })

  it("credits a BTC invoice paid in full", async () => {
    const test = await shop(btcApi(["40000"]))
    await ambossCheckout({ session_id: SESSION, token: test.token }, test.container, test.client)
    await expect(
      reconcileAmboss(delivery(completed({ amount: "31250" })), test.container, test.client),
    ).resolves.toEqual({ state: "paid" })
    expect(test.run).toHaveBeenCalledTimes(1)
    expect(test.state()).toMatchObject({ settled: true, settle_amount: "31250" })
  })

  it("gives BeSlimNow its own key and wallet, or the shop's when it has none", () => {
    expect(getAmbossConfig(env)).toMatchObject({ beslimnowApiKey: env.AMBOSS_API_KEY, beslimnowWalletId: WALLET })
    expect(
      getAmbossConfig({ ...env, AMBOSS_BESLIMNOW_API_KEY: "amb_test_bsn", AMBOSS_BESLIMNOW_WALLET_ID: "wal_bsn" }),
    ).toMatchObject({ beslimnowApiKey: "amb_test_bsn", beslimnowWalletId: "wal_bsn" })
    // A live BeSlimNow key next to a sandbox shop key would mix real and test money.
    expect(() => getAmbossConfig({ ...env, AMBOSS_BESLIMNOW_API_KEY: "amb_live_bsn" })).toThrow(/same environment/)
  })

  it("opens BeSlimNow invoices on BeSlimNow's own wallet, priced in BTC", async () => {
    process.env = { ...process.env, AMBOSS_BESLIMNOW_API_KEY: "amb_test_bsn", AMBOSS_BESLIMNOW_WALLET_ID: "wal_bsn" }
    const network = btcApi(["40000"], "wal_bsn")
    const order = {
      order_number: "VP-123456-ABCD",
      status: "awaiting_payment",
      paid_at: null,
      email: "tester@example.com",
      total: 12.5,
      currency: "usd",
      country: "US",
    }
    const container = {
      resolve: (name: string) =>
        name === BESLIMNOW_MODULE
          ? { listBeslimnowOrders: async () => [order] }
          : { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
    } as unknown as MedusaContainer
    const client = createAmbossClient(
      { apiKey: "amb_test_bsn", webhookSecret: env.AMBOSS_WEBHOOK_SECRET },
      network.fetch,
    )
    const invoice = await openBeslimnowInvoice(
      { order_number: order.order_number, attempt: 1, return_url: "https://www.beslimnow.com/order/VP-123456-ABCD" },
      container,
      client,
    )
    expect(invoice).toMatchObject({ id: "tx_1", status: "created", amount: 12.5, currency: "usd" })
    const created = network.calls.find((call) => call.operation === "CreateReceiveTransaction")!
    expect(created.variables.input).toMatchObject({
      wallet_id: "wal_bsn",
      amount: "31250",
      expires_in_seconds: 900,
      idempotency_key: "beslimnow:VP-123456-ABCD:1",
    })
  })

  it("takes Amboss's Lightning USDT wallet, which it labels USDTL", async () => {
    const lightning = ambossApi({ GetWallet: () => wallet({ symbol: "USDTL" }) })
    const provider = new AmbossProvider({}, { ...getAmbossConfig(), fetch: lightning.fetch })
    const session = await provider.initiatePayment({
      amount: 125,
      currency_code: "usd",
      context: { idempotency_key: SESSION },
    })
    expect(readAmboss(session.data, getAmbossConfig().webhookSecret)).toMatchObject({
      asset_symbol: "USDTL",
      amount_minor: "125000000",
    })
  })

  it("opens a sandbox invoice that is told to complete, and reuses it while it is open", async () => {
    const test = await shop()
    const result = await ambossCheckout(
      { session_id: SESSION, token: test.token, country: "fr" },
      test.container,
      test.client,
    )
    expect(result).toEqual({ url: "https://ambosspay.com/checkout/chk_tx_1" })
    const created = test.network.calls.find((call) => call.operation === "CreateReceiveTransaction")!
    const input = created.variables.input as Record<string, unknown>
    expect(input).toMatchObject({
      wallet_id: WALLET,
      amount: "12500000",
      idempotency_key: `${SESSION}:1`,
      checkout: {
        success_url: "https://shop.example/fr/order/confirmed?id=order_1",
        return_url: "https://shop.example/fr/order/confirmed?id=order_1",
      },
    })
    expect(typeof input.amount).toBe("string")
    expect(JSON.parse(String(input.metadata))).toEqual({
      payment_session_id: SESSION,
      order_id: "order_1",
      amb_sandbox_behavior: "complete",
    })
    await expect(
      ambossCheckout({ session_id: SESSION, token: test.token }, test.container, test.client),
    ).resolves.toEqual(result)
    expect(test.network.calls.filter((call) => call.operation === "CreateReceiveTransaction")).toHaveLength(1)
  })

  it.each(["token", "tester", "total", "canceled", "country"])("refuses the invoice link for a bad %s", async (kind) => {
    const test = await shop()
    let token = test.token
    if (kind === "token") token = "0".repeat(64)
    if (kind === "tester") test.order.email = "someone@example.com"
    if (kind === "total") test.order.total = 13
    if (kind === "canceled") test.order.status = "canceled"
    if (kind === "country") test.order.shipping_address = { country_code: "DE" }
    await expect(ambossCheckout({ session_id: SESSION, token }, test.container, test.client)).rejects.toThrow()
    expect(test.network.calls.some((call) => call.operation === "CreateReceiveTransaction")).toBe(false)
  })

  it("verifies the webhook over the raw body at the edge and logs only the reason code", async () => {
    const logger = { warn: jest.fn() }
    const guard = async (input: AmbossWebhookInput) => {
      const next = jest.fn()
      const req = {
        rawBody: input.payload.rawData,
        headers: input.payload.headers,
        scope: { resolve: () => logger },
      }
      await ambossWebhookGuard(req as never, {} as never, next)
      return next.mock.calls[0]?.[0] as MedusaError | undefined
    }
    expect(await guard(delivery(completed()))).toBeUndefined()

    const tampered = delivery(completed(), { body: JSON.stringify(completed({ amount: "1" })) })
    const stale = delivery(completed(), { timestamp: Math.floor(Date.now() / 1000) - 301 })
    const forged = delivery(completed(), { secret: "whsec_someone_else" })
    for (const [input, code] of [
      [tampered, "signature_mismatch"],
      [stale, "timestamp_out_of_tolerance"],
      [forged, "signature_mismatch"],
    ] as const) {
      const error = await guard(input)
      expect(error).toBeInstanceOf(MedusaError)
      expect(error?.type).toBe(MedusaError.Types.UNAUTHORIZED)
      expect(logger.warn).toHaveBeenLastCalledWith(`Amboss webhook rejected code=${code}`)
    }
    expect(JSON.stringify(logger.warn.mock.calls)).not.toContain("12500000")
  })

  it("settles a sandbox receive and credits the order exactly once, replays included", async () => {
    const test = await shop()
    await ambossCheckout({ session_id: SESSION, token: test.token }, test.container, test.client)
    await expect(guardAmbossFulfillment({ order_id: "order_1" }, test.container)).rejects.toThrow(/on hold/)

    // Medusa queues the raw body; Redis hands a Buffer back as { type: "Buffer", data }.
    const signed = delivery(completed())
    const queued = { ...signed, payload: { ...signed.payload, rawData: signed.payload.rawData.toJSON() } }
    await expect(reconcileAmboss(queued, test.container, test.client)).resolves.toEqual({ state: "paid" })
    expect(test.run).toHaveBeenCalledTimes(1)
    expect(test.run).toHaveBeenCalledWith({
      input: { action: "captured", data: { session_id: SESSION, amount: 12.5 } },
    })
    expect(test.state()).toMatchObject({
      settled: true,
      settled_transaction: "tx_1",
      settle_amount: "12500000",
      events: ["payment.completed:tx_1"],
    })
    expect(test.session.status).toBe("authorized")

    // At-least-once delivery: the same event again, and twice at once, credits nothing more.
    await expect(reconcileAmboss(signed, test.container, test.client)).resolves.toEqual({ state: "duplicate" })
    await Promise.all([
      reconcileAmboss(signed, test.container, test.client),
      reconcileAmboss(signed, test.container, test.client),
    ])
    expect(test.run).toHaveBeenCalledTimes(1)
    await expect(guardAmbossFulfillment({ order_id: "order_1" }, test.container)).resolves.toEqual({ allowed: true })
    // Paid: the "Pay" link goes back to the order instead of opening another invoice.
    await expect(
      ambossCheckout({ session_id: SESSION, token: test.token, country: "de" }, test.container, test.client),
    ).resolves.toEqual({ url: "https://shop.example/de/order/confirmed?id=order_1" })
  })

  it("credits settle_amount: a short settlement is held for review, never captured", async () => {
    const test = await shop()
    await ambossCheckout({ session_id: SESSION, token: test.token }, test.container, test.client)
    await expect(
      reconcileAmboss(delivery(completed({ settle: "12000000" })), test.container, test.client),
    ).resolves.toEqual({ state: "review" })
    expect(test.run).not.toHaveBeenCalled()
    expect(test.state()).toMatchObject({ settled: false, review: "underpaid" })
  })

  it("ignores events that aren't this shop's, and changes nothing for unpaid ones", async () => {
    const test = await shop()
    await ambossCheckout({ session_id: SESSION, token: test.token }, test.container, test.client)
    const other = { ...completed(), wallet_id: "wal_other" }
    const unknown = completed({ transaction: "tx_unknown" })
    const expired = { ...completed(), id: "payment.expired:tx_1", event_type: "payment.expired" }
    await expect(reconcileAmboss(delivery(other), test.container, test.client)).resolves.toEqual({ state: "ignored" })
    await expect(reconcileAmboss(delivery(unknown), test.container, test.client)).resolves.toEqual({ state: "ignored" })
    await expect(reconcileAmboss(delivery(expired), test.container, test.client)).resolves.toEqual({ state: "open" })
    await expect(
      reconcileAmboss(delivery(completed(), { secret: "whsec_someone_else" }), test.container, test.client),
    ).resolves.toEqual({ state: "rejected" })
    expect(test.run).not.toHaveBeenCalled()
    expect(test.state().settled).toBe(false)
  })

  it("rejects session state that was changed outside the server", async () => {
    const test = await shop()
    const changed = { ...test.state(), amount_minor: "1" }
    expect(() => readAmboss({ amboss: changed }, env.AMBOSS_WEBHOOK_SECRET)).toThrow(/modified/)
    expect(() => readAmboss({ amboss: sealAmboss(changed, "whsec_other") }, env.AMBOSS_WEBHOOK_SECRET)).toThrow(
      /modified/,
    )
    await expect(test.provider.refundPayment({ amount: 1, data: test.session.data })).rejects.toThrow(
      /Amboss dashboard/,
    )
  })
})
