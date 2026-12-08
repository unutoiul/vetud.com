import { createHmac, timingSafeEqual } from "node:crypto"
import type {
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
import { AbstractPaymentProvider, BigNumber, MedusaError } from "@medusajs/framework/utils"
import type { BlueSnapSettings } from "../../lib/bluesnap-config"
import { BlueSnapClient, isBlueSnapToken, uncertainResult } from "./client"

type Data = Record<string, unknown>
type Logger = { warn: (message: string) => void; error: (message: string) => void }

export type BlueSnapState = {
  phase: "session" | "payment"
  session_id: string
  amount: number
  currency_code: string
  billing?: Data
  transaction_id?: string
  payment_method?: "card" | "wallet"
  card_brand?: string
  card_last4?: string
  captured?: boolean
  canceled?: boolean
  refunded?: number
}

/** What the browser may send with a session: the one-time token and a description of the card. */
export const BLUESNAP_TOKEN_FIELDS = ["pf_token", "payment_method", "card_brand", "card_last4", "three_ds_reference_id"]

/** Amounts in major units with at most two decimals, as BlueSnap expects. */
export function blueSnapAmount(value: unknown) {
  const amount = new BigNumber(value as number).numeric
  if (!Number.isFinite(amount) || amount <= 0 || Math.abs(amount * 100 - Math.round(amount * 100)) > 0.000001)
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Card payments need a positive total with at most two decimals.")
  return Math.round(amount * 100) / 100
}

function cardHolder(billing: Data = {}) {
  const text = (key: string) => (typeof billing[key] === "string" ? (billing[key] as string).trim() : "")
  const country = text("country_code").toLowerCase()
  const province = text("province").toUpperCase()
  const info: Record<string, string> = {
    firstName: text("first_name"),
    lastName: text("last_name"),
    email: text("email"),
    country,
    city: text("city"),
    address: text("address_1"),
    address2: text("address_2"),
    zip: text("postal_code"),
    phone: text("phone"),
    companyName: text("company"),
  }
  // BlueSnap only takes a state for the US and Canada, as a 2-letter code.
  if ((country === "us" || country === "ca") && /^[A-Z]{2}$/.test(province)) info.state = province
  return Object.fromEntries(Object.entries(info).filter(([, value]) => value))
}

/**
 * Cards, Apple Pay and Google Pay through BlueSnap. The browser turns the card (or wallet) into a
 * one-time BlueSnap token; this provider charges that token for the cart's total when the order is
 * placed. The session state is signed, so the browser can't change the amount or the transaction.
 */
export default class BlueSnapProvider extends AbstractPaymentProvider<BlueSnapSettings> {
  static identifier = "bluesnap"
  private readonly settings: BlueSnapSettings
  private readonly client: BlueSnapClient
  private readonly moduleContainer: Record<string, unknown>

  constructor(container: Record<string, unknown>, options: BlueSnapSettings) {
    super(container, options)
    this.settings = options
    this.moduleContainer = container
    let logger: Logger | undefined
    try {
      logger = container.logger as Logger
    } catch {
      logger = undefined
    }
    this.client = new BlueSnapClient(options.username, options.password, options.sandbox, logger)
  }

  static validateOptions(options: Record<string, unknown>) {
    if (!options.username || !options.password)
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "BlueSnap needs an API username and password.")
    if (!Array.isArray(options.currencies) || !options.currencies.length)
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "BlueSnap needs at least one currency.")
  }

  private signature(value: string) {
    return createHmac("sha256", this.settings.password).update(`vetud-bluesnap-v1:${value}`).digest("hex")
  }

  private seal(state: BlueSnapState): Data {
    const bluesnap_state = JSON.stringify(state)
    return { bluesnap_state, bluesnap_signature: this.signature(bluesnap_state) }
  }

  private read(data?: Data, phase?: BlueSnapState["phase"]): BlueSnapState {
    const encoded = data?.bluesnap_state
    const signature = data?.bluesnap_signature
    if (
      typeof encoded !== "string" ||
      typeof signature !== "string" ||
      !/^[a-f0-9]{64}$/.test(signature) ||
      !timingSafeEqual(Buffer.from(signature), Buffer.from(this.signature(encoded)))
    ) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Payment details changed. Return to checkout and choose your payment method again.",
      )
    }
    const state = JSON.parse(encoded) as BlueSnapState
    if (phase && state.phase !== phase)
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This card payment is not ready for that action.")
    return state
  }

  private currency(code: string) {
    const currency = code.toLowerCase()
    if (!this.settings.currencies.includes(currency))
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `Card payment isn't available in ${currency.toUpperCase()}. Choose another payment method.`,
      )
    return currency
  }

  /** The session as the storefront sees it: signed state, display settings and the shopper's token. */
  private session(state: BlueSnapState, data: Data = {}): Data {
    const token: Data = {}
    for (const key of BLUESNAP_TOKEN_FIELDS) if (typeof data[key] === "string") token[key] = data[key]
    return {
      ...this.seal(state),
      amount: state.amount,
      currency_code: state.currency_code,
      sandbox: this.settings.sandbox,
      wallets_enabled: this.settings.walletsEnabled,
      three_d_secure: this.settings.threeDSecure,
      display_name: this.settings.displayName,
      merchant_country: this.settings.merchantCountry,
      capture: this.settings.capture,
      ...token,
    }
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    const sessionId = String(input.context?.idempotency_key ?? "")
    if (!sessionId) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Missing payment session identity.")
    const state: BlueSnapState = {
      phase: "session",
      session_id: sessionId,
      amount: blueSnapAmount(input.amount),
      currency_code: this.currency(input.currency_code),
      // Filled from the saved cart by prepareBlueSnapSessionWorkflow, never by the browser.
      billing: input.data?.billing as Data | undefined,
    }
    return { id: `bluesnap_${sessionId}`, status: "pending", data: this.session(state, input.data) }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    const previous = this.read(input.data, "session")
    // A changed cart drops any token: the shopper confirms the new total before paying.
    return {
      status: "pending",
      data: this.session({
        ...previous,
        amount: blueSnapAmount(input.amount),
        currency_code: this.currency(input.currency_code),
      }),
    }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const state = this.read(input.data)
    if (state.session_id !== input.context?.idempotency_key)
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Payment session does not match this checkout.")
    if (state.phase === "payment") {
      if (state.canceled) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This payment was canceled.")
      return { status: state.captured ? "captured" : "authorized", data: input.data }
    }
    const data = input.data ?? {}
    const method = data.payment_method === "wallet" ? "wallet" : data.payment_method === "card" ? "card" : null
    const token = data.pf_token
    if (!method || !isBlueSnapToken(token))
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter your card details in the secure payment form.")
    if (method === "wallet" && !this.settings.walletsEnabled)
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Apple Pay and Google Pay are not enabled.")

    const automatic = this.settings.capture === "automatic"
    const reference = typeof data.three_ds_reference_id === "string" ? data.three_ds_reference_id : ""
    const transaction = await this.client.createTransaction({
      cardTransactionType: automatic ? "AUTH_CAPTURE" : "AUTH_ONLY",
      amount: state.amount,
      currency: state.currency_code.toUpperCase(),
      pfToken: token,
      merchantTransactionId: state.session_id,
      ...(this.settings.softDescriptor ? { softDescriptor: this.settings.softDescriptor } : {}),
      // A wallet token already carries the payer's details; a card gets the checkout's billing address.
      ...(method === "card" ? { cardHolderInfo: cardHolder(state.billing) } : {}),
      ...(reference && /^[A-Za-z0-9_-]{1,100}$/.test(reference)
        ? { threeDSecure: { threeDSecureReferenceId: reference } }
        : {}),
    })
    const status = transaction.processingInfo?.processingStatus?.toLowerCase()
    if (!transaction.transactionId || status !== "success") throw uncertainResult()
    const paid: BlueSnapState = {
      phase: "payment",
      session_id: state.session_id,
      amount: state.amount,
      currency_code: state.currency_code,
      transaction_id: String(transaction.transactionId),
      payment_method: method,
      card_brand: transaction.creditCard?.cardType?.slice(0, 40),
      card_last4: /^\d{4}$/.test(transaction.creditCard?.cardLastFourDigits ?? "")
        ? transaction.creditCard?.cardLastFourDigits
        : undefined,
      captured: automatic,
    }
    return { status: automatic ? "captured" : "authorized", data: this.session(paid) }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    const state = this.read(input.data, "payment")
    if (state.canceled) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Cannot capture a canceled payment.")
    if (state.captured) return { data: input.data }
    // BlueSnap captures the whole authorization, so a smaller capture in Admin is refused.
    const captureId = input.context?.idempotency_key
    const captures = this.moduleContainer.captureService as
      | { retrieve: (id: string) => Promise<{ amount: unknown }> }
      | undefined
    if (captureId && captures) {
      const capture = await captures.retrieve(captureId)
      if (blueSnapAmount(capture.amount) !== state.amount)
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          "Capture the full card authorization. Refund any difference after capturing.",
        )
    }
    await this.client.updateTransaction("CAPTURE", state.transaction_id!)
    return { data: this.session({ ...state, captured: true }) }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const state = this.read(input.data, "payment")
    if (state.canceled) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Cannot refund a canceled payment.")
    if (!state.captured)
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Capture the card payment before refunding it, or cancel it.")
    const amount = blueSnapAmount(input.amount)
    const refunded = Math.round(((state.refunded ?? 0) + amount) * 100) / 100
    if (refunded > state.amount)
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "The refunds would exceed the card payment.")
    await this.client.refund(state.transaction_id!, amount)
    return { data: this.session({ ...state, refunded }) }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    const state = this.read(input.data)
    if (state.canceled) return { data: input.data }
    if (state.phase === "payment") {
      if (state.captured)
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This card payment was captured. Refund it instead.")
      // Releases the hold on the shopper's card (BlueSnap allows this for about 8 days).
      await this.client.updateTransaction("AUTH_REVERSAL", state.transaction_id!)
    }
    return { data: this.session({ ...state, canceled: true }) }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    // An unpaid session has nothing at BlueSnap to undo.
    if (!input.data?.bluesnap_state) return { data: input.data }
    const state = this.read(input.data)
    if (state.phase === "payment") return this.cancelPayment(input)
    return { data: input.data }
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    this.read(input.data)
    return { data: input.data }
  }

  async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    const state = this.read(input.data)
    return {
      data: input.data,
      status: state.canceled
        ? "canceled"
        : state.captured
          ? "captured"
          : state.phase === "payment"
            ? "authorized"
            : "pending",
    }
  }

  // Payments are confirmed synchronously when the order is placed; BlueSnap IPNs aren't used yet.
  async getWebhookActionAndData(_payload: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
    return { action: "not_supported" }
  }

}
