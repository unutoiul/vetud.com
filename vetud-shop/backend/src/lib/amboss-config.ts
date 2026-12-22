import { MedusaError } from "@medusajs/framework/utils"

/** Admin > Regions lists the provider as pp_<module id>_<provider id>. */
export const AMBOSS_PROVIDER = "pp_amboss_amboss"
/** Medusa's own webhook route takes it at /hooks/payment/<module id>_<provider id>. */
export const AMBOSS_WEBHOOK_PROVIDER = "amboss_amboss"
/** In sandbox, metadata.amb_sandbox_behavior decides how a test invoice ends (Amboss default: expire). */
export const AMBOSS_SANDBOX_BEHAVIORS = ["complete", "fail", "expire"] as const
export type AmbossSandboxBehavior = (typeof AMBOSS_SANDBOX_BEHAVIORS)[number]
/**
 * A dollar stablecoin wallet is charged the order's dollar value one to one. Amboss's USDT wallet
 * holds Tether on Lightning (a Taproot Asset), which it labels "USDTL". Any other asset (the live
 * wallets hold BTC since 2026-12-23) is charged at Amboss's own USD price for it when the invoice opens.
 */
export const DOLLAR_STABLECOINS = new Set(["USDT", "USDTL", "USDC"])
/**
 * A BTC invoice's amount is fixed when it opens, so it expires sooner than Amboss's default: the
 * shopper never pays an old price, and the pay link opens a freshly priced one. AMBOSS_INVOICE_SECONDS
 * overrides it.
 */
export const PRICED_INVOICE_SECONDS = 900

export function ambossError(message: string): never {
  throw new MedusaError(MedusaError.Types.NOT_ALLOWED, message)
}

function httpsOrigin(value: string, label: string) {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    ambossError(`${label} must be an https:// address.`)
  }
  if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash)
    ambossError(`${label} must be an https:// address without a path.`)
  return url.origin
}

/**
 * Amboss Payments: shoppers pay a Lightning invoice (Bitcoin, from Cash App, Strike and other
 * wallets) on Amboss's hosted checkout. Receive only: refunds
 * are made by hand from the Amboss dashboard. Off unless AMBOSS_ENABLED=true. The keys stay in the
 * environment; nothing here is logged.
 */
export function getAmbossConfig(env: NodeJS.ProcessEnv = process.env) {
  const enabled = env.AMBOSS_ENABLED === "true"
  const apiKey = env.AMBOSS_API_KEY?.trim() || ""
  const walletId = env.AMBOSS_WALLET_ID?.trim() || ""
  const webhookSecret = env.AMBOSS_WEBHOOK_SECRET?.trim() || ""
  const sandbox = !apiKey.startsWith("amb_live_")
  // BeSlimNow's own key and wallet (owner, 2026-12-23), so its payments land in its own wallet.
  // Left out, BeSlimNow uses the shop's (as in sandbox). Both keys are in one Amboss environment,
  // whose single webhook endpoint (one whsec_ secret) sends the events of both wallets here.
  const beslimnowApiKey = env.AMBOSS_BESLIMNOW_API_KEY?.trim() || apiKey
  const beslimnowWalletId = env.AMBOSS_BESLIMNOW_WALLET_ID?.trim() || walletId
  const sandboxBehavior = (env.AMBOSS_SANDBOX_BEHAVIOR?.trim() || "") as AmbossSandboxBehavior
  // Sandbox invoices settle without money, so a sandbox setup serves only these checkout emails.
  const testEmails = (env.AMBOSS_TEST_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
  const seconds = env.AMBOSS_INVOICE_SECONDS?.trim()
  const invoiceSeconds = seconds ? Number(seconds) : undefined
  const checkoutOrigin = httpsOrigin(
    env.AMBOSS_CHECKOUT_ORIGIN?.trim() || "https://ambosspay.com",
    "AMBOSS_CHECKOUT_ORIGIN",
  )
  const storefrontUrl = (env.STOREFRONT_URL || "http://localhost:8000").replace(/\/$/, "")
  if (enabled) {
    if (!/^amb_(?:test|live)_\S+$/.test(apiKey))
      ambossError("AMBOSS_API_KEY must be an Amboss service key: amb_test_… for sandbox, amb_live_… for live.")
    if (!/^[\w:-]{1,255}$/.test(walletId)) ambossError("Set AMBOSS_WALLET_ID to the wallet that receives payments.")
    if (!/^amb_(?:test|live)_\S+$/.test(beslimnowApiKey) || beslimnowApiKey.startsWith("amb_live_") === sandbox)
      ambossError("AMBOSS_BESLIMNOW_API_KEY must be an Amboss key from the same environment as AMBOSS_API_KEY.")
    if (!/^[\w:-]{1,255}$/.test(beslimnowWalletId))
      ambossError("Set AMBOSS_BESLIMNOW_WALLET_ID to the wallet that receives BeSlimNow payments.")
    if (!/^whsec_\S+$/.test(webhookSecret))
      ambossError("Set AMBOSS_WEBHOOK_SECRET to the whsec_… signing secret of this backend's Amboss webhook.")
    if (sandbox && !(AMBOSS_SANDBOX_BEHAVIORS as readonly string[]).includes(sandboxBehavior))
      ambossError("With a sandbox key, set AMBOSS_SANDBOX_BEHAVIOR to complete, fail or expire.")
    if (
      invoiceSeconds !== undefined &&
      (!Number.isInteger(invoiceSeconds) || invoiceSeconds < 60 || invoiceSeconds > 86_400)
    )
      ambossError("AMBOSS_INVOICE_SECONDS must be a whole number of seconds from 60 to 86400.")
    // Amboss sends the shopper back to the order page; its sandbox refused an http://localhost link
    // with BAD_REQUEST (2026-12-22), so catch that at start-up rather than at the first checkout.
    if (!storefrontUrl.startsWith("https://"))
      ambossError("Amboss needs an https STOREFRONT_URL to send shoppers back to their order.")
  }
  return {
    enabled,
    apiKey,
    walletId,
    beslimnowApiKey,
    beslimnowWalletId,
    webhookSecret,
    sandbox,
    sandboxBehavior,
    testEmails,
    invoiceSeconds,
    checkoutOrigin,
    storefrontUrl,
  }
}

export type AmbossConfig = ReturnType<typeof getAmbossConfig>

/**
 * Cash App · Bitcoin is for US deliveries only (owner, 2026-12-23): Cash App is a US app. Lowercase
 * ISO country codes; the shop sends the delivery country, BeSlimNow its order's country.
 */
export const AMBOSS_COUNTRIES: ReadonlySet<string> = new Set(["us"])

export const ambossCountryAllowed = (country?: string | null) =>
  AMBOSS_COUNTRIES.has((country ?? "").trim().toLowerCase())

/**
 * Whether a checkout with this email, delivering to this country, may pay with Amboss: everyone in
 * AMBOSS_COUNTRIES when live, testers only in sandbox.
 */
export function ambossAllowedFor(config: AmbossConfig, email: string | null | undefined, country: string | null | undefined) {
  if (!config.enabled || !ambossCountryAllowed(country)) return false
  if (!config.sandbox && !config.testEmails.length) return true
  return Boolean(email && config.testEmails.includes(email.trim().toLowerCase()))
}
