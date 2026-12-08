import { MedusaError } from "@medusajs/framework/utils"
import { blueSnapApiBase } from "../../lib/bluesnap-config"

type Logger = { warn: (message: string) => void; error: (message: string) => void }

/** BlueSnap's one-time tokens are signed JWT-style strings (about 320 characters, with dots). */
export function isBlueSnapToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9._~-]{8,2048}$/.test(value)
}
type BlueSnapErrorItem = { errorName?: string; code?: string | number; description?: string }

/** Issuer and card answers: the payment definitely did not go through, so the shopper may try again. */
const DECLINES = new Set([
  "DO_NOT_HONOR",
  "INSUFFICIENT_FUNDS",
  "EXPIRED_CARD",
  "CVV_ERROR",
  "CALL_ISSUER",
  "LIMIT_EXCEEDED",
  "INVALID_CARD_NUMBER",
  "INVALID_CARD_TYPE",
  "INVALID_TRANSACTION",
  "CARD_LOST_OR_STOLEN",
  "PICKUP_CARD",
  "RESTRICTED_CARD",
  "HIGH_RISK_ERROR",
  "INVALID_AMOUNT",
  "AUTHORIZATION_AMOUNT_NOT_VALID",
  "INCORRECT_INFORMATION",
  "PROCESSING_GENERAL_DECLINE",
  "THREE_D_SECURE_FAILURE",
  "THREE_D_SECURITY_AUTHENTICATION_REQUIRED",
  "STRONG_CUSTOMER_AUTHENTICATION_REQUIRED",
  "FRAUD_DETECTED",
  "CARD_NOT_SUPPORTED",
])

/** Gateway or network trouble during a money-moving call: the result is unknown, so never retry blindly. */
const UNCERTAIN = new Set([
  "PROCESSING_TIMEOUT",
  "THE_ISSUER_IS_UNAVAILABLE_OR_OFFLINE",
  "SYSTEM_TECHNICAL_ERROR",
  "BLS_CONNECTION_PROBLEM",
  "GENERAL_PAYMENT_PROCESSING_ERROR",
])

export class BlueSnapDeclined extends MedusaError {
  constructor(readonly errorName: string) {
    super(
      MedusaError.Types.NOT_ALLOWED,
      errorName.startsWith("THREE_D") || errorName === "STRONG_CUSTOMER_AUTHENTICATION_REQUIRED"
        ? "Your bank needs to confirm this payment. Re-enter your card details and complete the bank check."
        : "The payment was declined. Check your card details or use another card or payment method.",
    )
  }
}

export function uncertainResult() {
  return new MedusaError(
    MedusaError.Types.UNEXPECTED_STATE,
    "The card payment result could not be confirmed. Do not pay again; contact us and we will check the transaction first.",
  )
}

/** Admin's capture, void or refund got no clear answer: it may or may not have happened at BlueSnap. */
function adminUncertain(action: string) {
  return new MedusaError(
    MedusaError.Types.UNEXPECTED_STATE,
    `BlueSnap didn't confirm the ${action}. Check the transaction in the BlueSnap console before trying again.`,
  )
}

function unavailable() {
  return new MedusaError(
    MedusaError.Types.UNEXPECTED_STATE,
    "Card payments are unavailable right now. Choose another payment method or try again later.",
  )
}

export type BlueSnapTransaction = {
  transactionId?: string
  amount?: number
  currency?: string
  cardTransactionType?: string
  processingInfo?: { processingStatus?: string }
  creditCard?: { cardLastFourDigits?: string; cardType?: string }
  wallet?: { walletType?: string }
}

/**
 * The BlueSnap Payment API (JSON, Basic auth). Money-moving calls are sent once: a timeout or server
 * error is reported as an unknown result, never retried, so a card is not charged twice.
 */
export class BlueSnapClient {
  private readonly base: string
  private readonly authorization: string

  constructor(
    username: string,
    password: string,
    sandbox: boolean,
    private readonly logger?: Logger,
  ) {
    this.base = blueSnapApiBase(sandbox)
    this.authorization = `Basic ${Buffer.from(`${username}:${password}`).toString("base64")}`
  }

  private async send(method: "POST" | "PUT", path: string, body?: unknown) {
    try {
      return await fetch(`${this.base}${path}`, {
        method,
        headers: {
          Authorization: this.authorization,
          "Content-Type": "application/json",
          Accept: "application/json",
          "bluesnap-version": "3.0",
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      })
    } catch {
      return null
    }
  }

  /**
   * Reads a failed answer. Only the error names are logged: never card data or tokens. Capture, void
   * and refund are run from Admin, so their messages speak to the shop owner rather than the shopper.
   */
  private async failure(response: Response, action: string, movesMoney: boolean, admin = false): Promise<never> {
    let items: BlueSnapErrorItem[] = []
    try {
      const parsed = (await response.json()) as { message?: BlueSnapErrorItem[] }
      if (Array.isArray(parsed?.message)) items = parsed.message
    } catch {
      // A non-JSON error body still maps by status below.
    }
    const names = items.map((item) => `${item.errorName ?? "?"}(${item.code ?? "?"})`).join(", ") || "no details"
    if (response.status === 401 || response.status === 403) {
      // Wrong API credentials, or this server's IP is not in BlueSnap's Authorized IPs list.
      this.logger?.error(`BlueSnap ${action}: HTTP ${response.status} ${names}. Check the API user and Authorized IPs.`)
      throw unavailable()
    }
    this.logger?.warn(`BlueSnap ${action}: HTTP ${response.status} ${names}`)
    const uncertain = items.some((item) => item.errorName && UNCERTAIN.has(item.errorName))
    if (admin && response.status >= 400 && response.status < 500 && !uncertain) {
      const errorNames = items.map((item) => item.errorName).filter(Boolean)
      const hint = errorNames.includes("INSUFFICIENT_FUNDS_FOR_REFUND")
        ? "Your BlueSnap balance doesn't cover it yet (recent payments may not have settled). Try again later, or refund from the BlueSnap console."
        : "Nothing was changed. Check the transaction in the BlueSnap console."
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `BlueSnap refused the ${action} (${errorNames.join(", ") || `HTTP ${response.status}`}). ${hint}`,
      )
    }
    const decline = items.find((item) => item.errorName && DECLINES.has(item.errorName))
    if (decline?.errorName) throw new BlueSnapDeclined(decline.errorName)
    if (movesMoney && (response.status >= 500 || uncertain)) throw admin ? adminUncertain(action) : uncertainResult()
    if (response.status === 400 || response.status === 422)
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "The card payment could not be processed. Check your details or choose another payment method.",
      )
    throw movesMoney ? uncertainResult() : unavailable()
  }

  /** A one-time token for the card fields or the wallet button. It lasts 60 minutes. */
  async createPaymentFieldsToken() {
    const response = await this.send("POST", "/services/2/payment-fields-tokens")
    if (!response) throw unavailable()
    if (response.status !== 201) return this.failure(response, "token", false)
    const token = response.headers.get("location")?.split("/").pop()?.trim()
    if (!isBlueSnapToken(token)) {
      this.logger?.error("BlueSnap token: the Location header did not hold a token.")
      throw unavailable()
    }
    return token
  }

  async createTransaction(body: Record<string, unknown>) {
    const response = await this.send("POST", "/services/2/transactions", body)
    if (!response) throw uncertainResult()
    if (!response.ok) return this.failure(response, "transaction", true)
    try {
      return (await response.json()) as BlueSnapTransaction
    } catch {
      throw uncertainResult()
    }
  }

  /** CAPTURE or AUTH_REVERSAL (a void) of an earlier authorization. */
  async updateTransaction(cardTransactionType: "CAPTURE" | "AUTH_REVERSAL", transactionId: string) {
    const action = cardTransactionType === "CAPTURE" ? "capture" : "void"
    const response = await this.send("PUT", "/services/2/transactions", { cardTransactionType, transactionId })
    if (!response) throw adminUncertain(action)
    if (!response.ok) return this.failure(response, action, true, true)
    try {
      return (await response.json()) as BlueSnapTransaction
    } catch {
      return {}
    }
  }

  async refund(transactionId: string, amount: number) {
    const response = await this.send(
      "POST",
      `/services/2/transactions/refund/${encodeURIComponent(transactionId)}`,
      { amount, reason: "Refund from VETUD admin" },
    )
    if (!response) throw adminUncertain("refund")
    if (!response.ok) return this.failure(response, "refund", true, true)
    try {
      return (await response.json()) as { refundTransactionId?: string | number; refundStatus?: string }
    } catch {
      return {}
    }
  }

  /** Registers the shop's domains for Apple Pay (the verification file must already be served). */
  async onboardApplePayDomains(domains: string[]) {
    const response = await this.send("POST", "/services/2/wallets/onboarding", {
      walletType: "APPLE_PAY",
      applePay: { domains },
    })
    if (!response) throw unavailable()
    if (!response.ok) return this.failure(response, "apple-pay-onboarding", false)
  }
}
