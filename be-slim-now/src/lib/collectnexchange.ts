import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"

/**
 * Collect&Exchange's public payment API (cards and local methods on their hosted page). Only what
 * this site needs; which order gets paid, and when, is decided in lib/payment.ts.
 * Docs: https://api.collectnexchange.cy/docs/acquiring/overview
 *
 * Every request is signed with the terminal's API secret over a fixed list of fields, joined and
 * ended with ";" (docs/acquiring/authentication). The fields and their order differ per call.
 */

export type CollectConfig = { terminal: string; secret: string; baseUrl: string }

/** Both values come from the terminal's page in their Platform. Without both, online payment is off. */
export function collectConfig(): CollectConfig | null {
  const terminal = process.env.COLLECTNEXCHANGE_TERMINAL_UUID?.trim()
  const secret = process.env.COLLECTNEXCHANGE_API_SECRET?.trim()
  if (!terminal || !secret) return null
  const baseUrl = process.env.COLLECTNEXCHANGE_API_URL?.trim().replace(/\/$/, "") || "https://api.collectnexchange.cy"
  return { terminal, secret, baseUrl: `${baseUrl}/api/public/v1/acquiring` }
}

/** status_id in their API (docs/acquiring/order-status). 8 is crypto only. */
const STATUS = {
  1: "created",
  2: "pending",
  3: "paid",
  4: "failed",
  5: "refunded",
  6: "canceled",
  7: "expired",
} as const

export type PaymentStatus = (typeof STATUS)[keyof typeof STATUS]

/** A payment as we use it: one try at paying one of our orders. */
export type Payment = {
  /** Who takes it: Collect&Exchange (cards and local methods) or Amboss (lib/amboss.ts). */
  provider: "collectnexchange" | "amboss"
  id: string
  terminal: string
  /** Our own reference for this try (external_order_id). */
  reference: string
  amount: number
  currency: string
  status: PaymentStatus
  /** The method we asked for, when their gateway reports it back. */
  scheme: string | null
  checkoutUrl: string | null
  /** True on a test terminal: no money moves. */
  test: boolean
}

type ApiOrder = {
  uuid?: string
  terminal_uuid?: string
  external_order_id?: string
  amount?: number | string
  currency?: { symbol?: string } | null
  status_id?: number
  requested_payment_scheme?: string | null
  checkout_url?: string | null
  is_test?: boolean
}

/** Their order in our words, or null when it isn't one we can use (a crypto status, missing fields). */
export function toPayment(order: ApiOrder | null | undefined): Payment | null {
  const status = STATUS[order?.status_id as keyof typeof STATUS]
  if (!order?.uuid || !order.external_order_id || !status) return null
  return {
    provider: "collectnexchange",
    id: order.uuid,
    terminal: order.terminal_uuid ?? "",
    reference: order.external_order_id,
    amount: Number(order.amount),
    currency: order.currency?.symbol ?? "",
    status,
    scheme: order.requested_payment_scheme ?? null,
    checkoutUrl: order.checkout_url ?? null,
    test: order.is_test === true,
  }
}

export class CollectError extends Error {
  constructor(
    readonly status: number,
    readonly data: unknown,
    call: string,
  ) {
    super(`Collect&Exchange ${call} ${status}: ${JSON.stringify(data)?.slice(0, 400)}`)
  }
}

const hmac = (secret: string, text: string) => createHmac("sha256", secret).update(text).digest("hex")

const canonical = (fields: (string | number | undefined)[]) => fields.map((field) => `${field ?? ""};`).join("")

async function call<T>(
  config: CollectConfig,
  method: "GET" | "POST",
  path: string,
  signed: (string | number | undefined)[] | null,
  body?: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(`${config.baseUrl}${path}`, {
    method,
    headers: {
      accept: "application/json",
      ...(body && { "content-type": "application/json" }),
      ...(signed && { signature: hmac(config.secret, canonical(signed)) }),
    },
    body: body && JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  })
  const json = (await res.json().catch(() => null)) as { data?: T } | null
  if (!res.ok) throw new CollectError(res.status, json, `${method} ${path.split("?")[0]}`)
  return json?.data as T
}

export type ReadyMethod = { payment_scheme: string; currency: string; ready?: boolean }

/** The methods switched on for our terminal, each with its currency. Empty on terminals that don't list them. */
export async function readyMethods(config: CollectConfig): Promise<ReadyMethod[]> {
  const data = await call<{ available_methods?: ReadyMethod[] }>(
    config,
    "GET",
    `/terminals/${config.terminal}/fee-terms`,
    [config.terminal],
  )
  return (data?.available_methods ?? []).filter((method) => method.payment_scheme && method.ready !== false)
}

/** Billing countries a method works in. Empty when they don't list any for it. */
export async function methodCountries(config: CollectConfig, scheme: string, currency: string): Promise<string[]> {
  const data = await call<{ countries?: { code: string }[] }>(
    config,
    "GET",
    `/terminals/${config.terminal}/methods/${encodeURIComponent(scheme)}/countries?sell_currency=${currency}`,
    [config.terminal],
  )
  return (data?.countries ?? []).map((country) => country.code)
}

/** Every currency their card payments take. */
export async function fiatCurrencies(config: CollectConfig): Promise<string[]> {
  const data = await call<{ alpha: string }[]>(config, "GET", "/fiat/currencies", null)
  return (data ?? []).map((currency) => currency.alpha)
}

/** Registers the buyer, or finds them again: the same email always gives the same payer. */
export async function registerPayer(
  config: CollectConfig,
  buyer: { email: string; name: string; phone: string; country: string },
): Promise<string> {
  // "Anna Maria Smith" → "Anna Maria" + "Smith"; a single word is only a first name.
  const [, first = buyer.name, last = ""] = /^(.+)\s+(\S+)$/.exec(buyer.name.trim()) ?? []
  const data = await call<{ payer_uuid: string }>(
    config,
    "POST",
    "/payer/register",
    [buyer.email, first, last, buyer.country, ""],
    {
      terminal_uuid: config.terminal,
      email: buyer.email,
      name: first,
      ...(last && { last_name: last }),
      billing_country: buyer.country,
      // Their format; anything else would refuse the whole registration.
      ...(/^[\d\s+()-]{7,32}$/.test(buyer.phone) && { phone: buyer.phone }),
    },
  )
  return data.payer_uuid
}

/**
 * Opens one payment and returns it with the address of its payment page. A reference can be used
 * once: asking again with the same one gives back the payment that has it.
 */
export async function createPayment(
  config: CollectConfig,
  input: {
    payer: string
    amount: number
    currency: string
    country: string
    reference: string
    scheme?: string
    returnUrl: string
    webhookUrl: string
  },
): Promise<Payment> {
  // They only take https addresses, so a local copy of the site sends none.
  const https = (url: string) => (url.startsWith("https://") ? url : undefined)
  const order = await call<ApiOrder>(
    config,
    "POST",
    "/order/card",
    [input.amount, input.currency, input.payer, input.country, "", "", input.reference],
    {
      terminal_uuid: config.terminal,
      payer_uuid: input.payer,
      amount: input.amount,
      currency_alpha: input.currency,
      billing_country: input.country,
      external_order_id: input.reference,
      payment_scheme: input.scheme,
      webhook_url: https(input.webhookUrl),
      // Used only if "merchant redirect" is on for the terminal; otherwise buyers stay on their result page.
      complete_redirect_url: https(input.returnUrl),
      cancel_redirect_url: https(input.returnUrl),
    },
  ).catch((error: unknown) => {
    if (error instanceof CollectError && error.status === 409) return (error.data as { data?: ApiOrder } | null)?.data
    throw error
  })
  const payment = toPayment(order)
  if (!payment) throw new Error(`Collect&Exchange returned no usable order for ${input.reference}`)
  return payment
}

/** The payment with our reference, or null when there is none. */
export async function findPayment(config: CollectConfig, reference: string): Promise<Payment | null> {
  const query = new URLSearchParams({ terminal_uuid: config.terminal, external_order_id: reference })
  try {
    return toPayment(await call<ApiOrder>(config, "GET", `/order?${query}`, [config.terminal, reference]))
  } catch (error) {
    if (error instanceof CollectError && error.status === 404) return null
    throw error
  }
}

/** Whether a webhook really comes from them: `Signature-Body` is signed over the exact bytes of the body. */
export function isSignedByCollect(config: CollectConfig, rawBody: string, signature: string | null) {
  if (!signature) return false
  const expected = Buffer.from(hmac(config.secret, rawBody))
  const given = Buffer.from(signature.trim().toLowerCase())
  return expected.length === given.length && timingSafeEqual(expected, given)
}
