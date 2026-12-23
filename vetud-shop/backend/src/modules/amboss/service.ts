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
import { ambossClient, ambossRequest, createAmbossClient, type AmbossPayments } from "../../lib/amboss-client"
import { ambossError, type AmbossConfig } from "../../lib/amboss-config"
import {
  ambossRedirectToken,
  decimal,
  priceInAsset,
  pricedAtInvoice,
  readAmboss,
  sealAmboss,
  usdValue,
  type AmbossState,
} from "../../lib/amboss-state"
import { getExchangeRates } from "../../lib/currencies"

/** Tests pass `fetch` to stub the network; the server uses the shared client. */
type Options = AmbossConfig & { fetch?: typeof fetch }

/**
 * Amboss Payments (receive only). Choosing it reads the wallet and prices the order in its asset
 * (a dollar stablecoin one to one; BTC at Amboss's price, and again for each invoice); the hosted
 * invoice is created when the shopper opens it (/amboss/checkout), and the order is marked paid only
 * by a verified payment.completed webhook (src/workflows/amboss.ts), never by the redirect.
 */
export default class AmbossProvider extends AbstractPaymentProvider<Options> {
  static identifier = "amboss"
  private readonly client: AmbossPayments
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
    if (!sessionId) ambossError("Start the Amboss payment from checkout.")
    const amount = new BigNumber(input.amount).bigNumber!.toFixed()
    if (!decimal(amount).gt(0)) ambossError("An Amboss payment requires a positive order total.")
    const currency = input.currency_code.toUpperCase()
    const wallet = await ambossRequest(
      "wallet lookup",
      () => this.client.wallets.get(this.settings.walletId),
      this.logger,
    )
    if (wallet.id !== this.settings.walletId) ambossError("Amboss returned a different wallet.")
    if ((wallet.environment.type === "SANDBOX") !== this.settings.sandbox)
      ambossError("The Amboss key and wallet are not from the same environment (sandbox or live).")
    // BTC has no fixed dollar value: read Amboss's price for it (a stablecoin needs none).
    const price = pricedAtInvoice(wallet.asset.symbol)
      ? await ambossRequest("price lookup", () => this.client.walletPrice(wallet.id), this.logger)
      : null
    if (price && (price.id !== wallet.asset.id || price.precision !== wallet.asset.precision))
      ambossError("Amboss returned a price for a different asset.")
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
      amount_minor: priceInAsset(usd, { ...wallet.asset, usd: price?.usd }),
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
      ambossError("Your order total changed. Choose Cash App again to price the new total.")
    return { data: input.data, status: state.settled ? "captured" : "pending_authorization" }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const state = readAmboss(input.data, this.settings.webhookSecret)
    if (state.canceled) ambossError("This Amboss payment was canceled.")
    return { data: input.data, status: state.settled ? "captured" : "pending_authorization" }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    const state = readAmboss(input.data, this.settings.webhookSecret)
    if (!state.settled || state.canceled || state.review)
      ambossError("A verified, full Amboss payment is required before capture.")
    return { data: input.data }
  }

  async refundPayment(_input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    ambossError("Amboss payments are refunded by hand from the Amboss dashboard. Medusa sent nothing.")
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const state = readAmboss(input.data, this.settings.webhookSecret)
    if (state.settled) ambossError("This Amboss payment has settled; refund it from the Amboss dashboard instead.")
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
