import type { Payments } from "@ambosstech/payments"
import type {
  Logger,
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types"
import { AbstractPaymentProvider, BigNumber } from "@medusajs/framework/utils"
import { ambossClient, ambossRequest, createAmbossClient } from "../../lib/amboss-client"
import { ambossError, type AmbossConfig } from "../../lib/amboss-config"
import {
  ambossRedirectToken,
  decimal,
  readAmboss,
  sealAmboss,
  toMinorUnits,
  usdValue,
  type AmbossState,
} from "../../lib/amboss-state"
import { getExchangeRates } from "../../lib/currencies"

/** Tests pass `fetch` to stub the network; the server uses the shared client. */
type Options = AmbossConfig & { fetch?: typeof fetch }

/**
 * Orders are priced in US dollars, so only a dollar stablecoin wallet can take them. Amboss's USDT
 * wallet holds Tether on Lightning (a Taproot Asset), which it labels "USDTL".
 */
const DOLLAR_STABLECOINS = new Set(["USDT", "USDTL", "USDC"])

/**
 * Amboss Payments (receive only). Choosing it reads the wallet and fixes the USDT amount; the
 * hosted invoice is created when the shopper opens it (/amboss/checkout), and the order is marked
 * paid only by a verified payment.completed webhook (src/workflows/amboss.ts), never by the redirect.
 */
export default class AmbossProvider extends AbstractPaymentProvider<Options> {
  static identifier = "amboss"
  private readonly client: Payments
  private readonly settings: Options
  private readonly logger?: Logger

  constructor(cradle: Record<string, unknown>, options: Options) {
    super(cradle, options)
    this.settings = options
    this.logger = cradle.logger as Logger | undefined
    this.client = options.fetch ? createAmbossClient(options, options.fetch) : ambossClient()
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    const sessionId = input.context?.idempotency_key
    if (!sessionId) ambossError("Start the USDT payment from checkout.")
    const amount = new BigNumber(input.amount).bigNumber!.toFixed()
    if (!decimal(amount).gt(0)) ambossError("USDT payment requires a positive order total.")
    const currency = input.currency_code.toUpperCase()
    const wallet = await ambossRequest(
      "wallet lookup",
      () => this.client.wallets.get(this.settings.walletId),
      this.logger,
    )
    if (wallet.id !== this.settings.walletId) ambossError("Amboss returned a different wallet.")
    if ((wallet.environment.type === "SANDBOX") !== this.settings.sandbox)
      ambossError("The Amboss key and wallet are not from the same environment (sandbox or live).")
    if (!DOLLAR_STABLECOINS.has(wallet.asset.symbol.toUpperCase()))
      ambossError("This Amboss wallet doesn't hold a US-dollar stablecoin, so it can't price orders.")
    const usd = usdValue(amount, currency, currency === "USD" ? {} : await getExchangeRates())
    const state: AmbossState = {
      session_id: sessionId,
      amount,
      currency,
      usd: usd.toFixed(),
      wallet_id: wallet.id,
      asset_id: wallet.asset.id,
      asset_symbol: wallet.asset.symbol,
      precision: wallet.asset.precision,
      amount_minor: toMinorUnits(usd, wallet.asset.precision),
      sandbox: this.settings.sandbox,
      redirect_token: ambossRedirectToken(sessionId, this.settings.webhookSecret),
      invoices: [],
      events: [],
      settled: false,
      settled_transaction: "",
      settle_amount: "",
      canceled: false,
      review: "",
    }
    return { id: sessionId, status: "pending", data: { amboss: sealAmboss(state, this.settings.webhookSecret) } }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    const state = readAmboss(input.data, this.settings.webhookSecret)
    if (
      !decimal(state.amount).eq(new BigNumber(input.amount).bigNumber!) ||
      state.currency !== input.currency_code.toUpperCase()
    )
      ambossError("Your order total changed. Choose USDT again to price the new total.")
    return { data: input.data, status: state.settled ? "captured" : "pending_authorization" }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const state = readAmboss(input.data, this.settings.webhookSecret)
    if (state.canceled) ambossError("This USDT payment was canceled.")
    return { data: input.data, status: state.settled ? "captured" : "pending_authorization" }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    const state = readAmboss(input.data, this.settings.webhookSecret)
    if (!state.settled || state.canceled || state.review)
      ambossError("A verified, full Amboss payment is required before capture.")
    return { data: input.data }
  }

  async refundPayment(_input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    ambossError("USDT payments are refunded by hand from the Amboss dashboard. Medusa sent nothing.")
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const state = readAmboss(input.data, this.settings.webhookSecret)
    if (state.settled) ambossError("This USDT payment has settled; refund it from the Amboss dashboard instead.")
    return { data: { amboss: sealAmboss({ ...state, canceled: true }, this.settings.webhookSecret) } }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    // Core may clean up a failed creation before any state was written. Amboss has no cancel call:
    // an open invoice simply expires.
    if (!input.data?.amboss) return { data: input.data }
    return this.cancelPayment(input)
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    readAmboss(input.data, this.settings.webhookSecret)
    return { data: input.data }
  }

  async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    const state = readAmboss(input.data, this.settings.webhookSecret)
    return {
      data: input.data,
      status: state.canceled ? "canceled" : state.settled ? "captured" : "pending_authorization",
    }
  }

  // Webhooks are verified at /hooks/payment/amboss_amboss and settled by the subscriber
  // src/subscribers/amboss-payment-webhook.ts, which dedupes on event.id under a lock.
  async getWebhookActionAndData(_payload: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
    return { action: "not_supported" }
  }
}
