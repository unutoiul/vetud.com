import { MedusaError } from "@medusajs/framework/utils"

/** BlueSnap (Payroc) cards, Apple Pay and Google Pay. Turn it on per region in Admin as this provider. */
export const BLUESNAP_PROVIDER_ID = "pp_bluesnap_card"

export type BlueSnapCapture = "manual" | "automatic"

export type BlueSnapSettings = {
  username: string
  password: string
  sandbox: boolean
  currencies: string[]
  capture: BlueSnapCapture
  walletsEnabled: boolean
  threeDSecure: boolean
  softDescriptor?: string
  /** The name shown on the Apple Pay / Google Pay sheet. */
  displayName: string
  /** The merchant's country (not the shopper's), which Apple Pay and Google Pay need. */
  merchantCountry: string
}

/** What the storefront may know: never the API username or password. */
export type BlueSnapPublicConfig = {
  enabled: boolean
  sandbox: boolean
  currencies: string[]
  capture: BlueSnapCapture
  wallets_enabled: boolean
  three_d_secure: boolean
  display_name: string
  merchant_country: string
}

function fail(message: string): never {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message)
}

/**
 * Reads the BLUESNAP_* variables. Off unless BLUESNAP_ENABLED=true, so a missing key never breaks the
 * other payment methods. The environment defaults to the sandbox; set BLUESNAP_ENVIRONMENT=live only
 * with production API credentials.
 */
export function getBlueSnapSettings(env: NodeJS.ProcessEnv = process.env): BlueSnapSettings | null {
  if (env.BLUESNAP_ENABLED !== "true") return null
  const username = env.BLUESNAP_API_USERNAME?.trim()
  const password = env.BLUESNAP_API_PASSWORD?.trim()
  if (!username || !password) fail("Set BLUESNAP_API_USERNAME and BLUESNAP_API_PASSWORD when BlueSnap is enabled.")
  const environment = env.BLUESNAP_ENVIRONMENT?.trim() || "sandbox"
  if (!["sandbox", "live"].includes(environment)) fail("BLUESNAP_ENVIRONMENT must be sandbox or live.")
  const currencies = (env.BLUESNAP_CURRENCIES?.trim() || "usd")
    .split(",")
    .map((code) => code.trim().toLowerCase())
    .filter(Boolean)
  if (!currencies.length || currencies.some((code) => !/^[a-z]{3}$/.test(code)))
    fail("BLUESNAP_CURRENCIES must list 3-letter currency codes, e.g. usd,eur,gbp.")
  const capture = env.BLUESNAP_CAPTURE?.trim() || "manual"
  if (capture !== "manual" && capture !== "automatic") fail("BLUESNAP_CAPTURE must be manual or automatic.")
  // Card statements allow letters, digits, spaces and a few symbols, up to 20 characters.
  const softDescriptor = env.BLUESNAP_SOFT_DESCRIPTOR?.trim() || undefined
  if (softDescriptor && !/^[A-Za-z0-9 .&*-]{1,20}$/.test(softDescriptor))
    fail("BLUESNAP_SOFT_DESCRIPTOR must be 1-20 letters, digits, spaces or . & * -")
  const merchantCountry = (env.BLUESNAP_MERCHANT_COUNTRY?.trim() || "US").toUpperCase()
  if (!/^[A-Z]{2}$/.test(merchantCountry)) fail("BLUESNAP_MERCHANT_COUNTRY must be a 2-letter country code.")
  return {
    username,
    password,
    sandbox: environment !== "live",
    currencies: [...new Set(currencies)],
    capture,
    walletsEnabled: env.BLUESNAP_WALLETS_ENABLED === "true",
    threeDSecure: env.BLUESNAP_3DS === "true",
    softDescriptor,
    displayName: env.BLUESNAP_DISPLAY_NAME?.trim() || "VETUD Peptides",
    merchantCountry,
  }
}

export function getBlueSnapPublicConfig(env: NodeJS.ProcessEnv = process.env): BlueSnapPublicConfig {
  const settings = getBlueSnapSettings(env)
  return {
    enabled: !!settings,
    sandbox: settings?.sandbox ?? true,
    currencies: settings?.currencies ?? [],
    capture: settings?.capture ?? "manual",
    wallets_enabled: settings?.walletsEnabled ?? false,
    three_d_secure: settings?.threeDSecure ?? false,
    display_name: settings?.displayName ?? "VETUD Peptides",
    merchant_country: settings?.merchantCountry ?? "US",
  }
}

export function blueSnapApiBase(sandbox: boolean) {
  return sandbox ? "https://sandbox.bluesnap.com" : "https://ws.bluesnap.com"
}
