import { loadEnv, defineConfig } from "@medusajs/framework/utils"
import { getAmbossConfig } from "./src/lib/amboss-config"
import { getBlueSnapSettings } from "./src/lib/bluesnap-config"
import { getNmiConfig } from "./src/lib/nmi-config"
import { getPaygateConfig } from "./src/lib/paygate-config"

loadEnv(process.env.NODE_ENV || "development", process.cwd())

const REDIS_URL = process.env.REDIS_URL
const RESEND_API_KEY = process.env.RESEND_API_KEY

type ModuleConfig = {
  resolve: string
  id?: string
  options?: Record<string, unknown>
  dependencies?: string[]
}

const BACKEND_URL = (process.env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/$/, "")

// MakePay hosted crypto checkout. Fully off unless MAKEPAY_ENCRYPTION_KEY is set (generate one with
// `openssl rand -base64 32`); then connect the store in Admin > Settings > MakePay and enable
// `pp_makepay_makepay` on each region (see README).
const MAKEPAY_ENABLED = Boolean(process.env.MAKEPAY_ENCRYPTION_KEY)
// MakePay is tied to the backend address it was connected on: its webhook callback is
// `<address>/hooks/makepay/makepay_makepay`, and a different address blocks crypto checkout until
// a reconnect (which MakeCrypto refused after the Admin moved to admin.vetudpeptides.com,
// 2026-11-25). MAKEPAY_BACKEND_URL keeps MakePay on the address it was connected on
// (production: the railway.app address, which must stay attached to medusa-server).
const MAKEPAY_BACKEND_URL = (process.env.MAKEPAY_BACKEND_URL || BACKEND_URL).replace(/\/$/, "")
const makePayOptions = {
  authMode: "oauth" as const,
  backendUrl: MAKEPAY_BACKEND_URL,
  checkoutBaseUrl: process.env.MAKEPAY_CHECKOUT_ORIGIN || "https://pay.makecrypto.io",
  storefrontReturnUrl: `${(process.env.STOREFRONT_URL || "http://localhost:8000").replace(/\/$/, "")}/order/makepay-return`,
  encryptionKey: process.env.MAKEPAY_ENCRYPTION_KEY,
  lockingProvider: "makepay-postgres",
  settlementCurrency: process.env.MAKEPAY_SETTLEMENT_CURRENCY || "USDT",
  expirationTime: "12h",
  siteName: "Vetud Peptides",
}

const modules: ModuleConfig[] = [
  // Customers sign in with a 6-digit emailed code, no password (src/modules/email-code, owner
  // 2026-11-19). Admin users keep email and password.
  {
    resolve: "@medusajs/medusa/auth",
    options: {
      providers: [
        { resolve: "@medusajs/medusa/auth-emailpass", id: "emailpass" },
        { resolve: "./src/modules/email-code", id: "email-code" },
      ],
    },
  },
  { resolve: "./src/modules/localized-content" },
  // Orders and pop-up signups from the BeSlimNow pen page (be-slim-now/), in the tables
  // beslimnow_orders and beslimnow_subscribers. That site posts them to /beslimnow/* (owner, 2026-11-25).
  { resolve: "./src/modules/beslimnow" },
  // Receipts buyers upload after paying by Wise or bank transfer, on the shop and BeSlimNow (2026-12-23).
  { resolve: "./src/modules/payment-receipt" },
  // Product images and other uploads. Files are written to `<server dir>/static` and served at
  // /static; on Railway that folder is a persistent volume (see README).
  {
    resolve: "@medusajs/medusa/file",
    options: {
      providers: [
        {
          resolve: "@medusajs/medusa/file-local",
          id: "local",
          options: { backend_url: `${BACKEND_URL}/static` },
        },
      ],
    },
  },
  // Medusa's Search Module, backed by Meilisearch. Index declarations live in src/search.
  {
    resolve: "@medusajs/medusa/search",
    options: {
      providers: [
        {
          resolve: "@rokmohar/medusa-plugin-meilisearch/providers/meilisearch",
          id: "meilisearch",
          options: {
            config: {
              host: process.env.MEILISEARCH_HOST || "http://localhost:7700",
              apiKey: process.env.MEILISEARCH_API_KEY,
            },
          },
        },
      ],
    },
  },
  // Transactional email. Without a Resend key (local dev), emails are logged to the console instead.
  {
    resolve: "@medusajs/medusa/notification",
    options: {
      providers: [
        RESEND_API_KEY
          ? {
              resolve: "./src/modules/resend",
              id: "resend",
              options: {
                channels: ["email"],
                api_key: RESEND_API_KEY,
                from: process.env.RESEND_FROM_EMAIL,
              },
            }
          : {
              resolve: "@medusajs/medusa/notification-local",
              id: "local",
              options: {
                channels: ["email"],
              },
            },
      ],
    },
  },
]

// Production infrastructure: Redis-backed caching, events, workflows and locking.
// Without REDIS_URL, Medusa falls back to its in-memory/local defaults (fine for local dev).
if (REDIS_URL) {
  modules.push(
    {
      resolve: "@medusajs/medusa/caching",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/caching-redis",
            id: "caching-redis",
            is_default: true,
            options: { redisUrl: process.env.CACHE_REDIS_URL || REDIS_URL },
          },
        ],
      },
    },
    {
      resolve: "@medusajs/medusa/event-bus-redis",
      options: { redisUrl: REDIS_URL },
    },
    {
      resolve: "@medusajs/medusa/workflow-engine-redis",
      options: { redis: { redisUrl: REDIS_URL } },
    },
    {
      resolve: "@medusajs/medusa/locking",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/locking-redis",
            id: "locking-redis",
            is_default: true,
            options: { redisUrl: process.env.LOCKING_REDIS_URL || REDIS_URL },
          },
          // MakePay serialises OAuth token refresh and payment effects with a Postgres lock.
          ...(MAKEPAY_ENABLED ? [{ resolve: "@medusajs/medusa/locking-postgres", id: "makepay-postgres" }] : []),
        ],
      },
    },
  )
} else if (MAKEPAY_ENABLED) {
  modules.push({
    resolve: "@medusajs/medusa/locking",
    options: {
      providers: [
        {
          resolve: "@medusajs/medusa/locking-postgres",
          id: "makepay-postgres",
          is_default: true,
        },
      ],
    },
  })
}

// Payment providers besides the built-in manual/bank-transfer one. The Payment Module takes a single
// providers list, so every optional provider is added here. Enable each one on a region in Admin
// (Settings > Regions) as `pp_<resolve id>_<id>`, e.g. pp_nmi_primary.
const paymentProviders: ModuleConfig[] = []
const paygate = getPaygateConfig()
// Checkout and settlement use the same configured wallets and callback secret.
if (paygate.enabled) {
  if (paygate.cardWallet)
    paymentProviders.push({ resolve: "./src/modules/paygate", id: "card", options: { ...paygate, mode: "card" } })
  if (Object.keys(paygate.wallets).length)
    paymentProviders.push({ resolve: "./src/modules/paygate", id: "crypto", options: { ...paygate, mode: "crypto" } })
}
const nmi = getNmiConfig()
if (nmi.enabled) {
  paymentProviders.push({
    resolve: "./src/modules/nmi",
    id: "primary",
    options: {
      securityKey: process.env.NMI_SECURITY_KEY,
      tokenizationKey: process.env.NMI_TOKENIZATION_KEY,
      webhookSecret: process.env.NMI_WEBHOOK_SECRET,
      captureMethod: "auth",
      secCode: "WEB",
      sandbox: nmi.sandbox,
      accountCurrency: nmi.currency_code,
      merchantCountry: nmi.merchant_country,
      achEnabled: nmi.ach_enabled,
      walletsEnabled: nmi.wallets_enabled,
    },
  } as ModuleConfig)
}
// BlueSnap (Payroc): cards, Apple Pay and Google Pay. Off unless BLUESNAP_ENABLED=true.
const bluesnap = getBlueSnapSettings()
if (bluesnap) {
  paymentProviders.push({ resolve: "./src/modules/bluesnap", id: "card", options: bluesnap } as ModuleConfig)
}
// Amboss Payments: Bitcoin over Lightning (Cash App and other wallets) on Amboss's hosted checkout,
// receive only (refunds by hand from the Amboss dashboard). Off unless AMBOSS_ENABLED=true; a sandbox
// key, or a live one with AMBOSS_TEST_EMAILS set, serves those checkouts only.
// Region provider pp_amboss_amboss; Amboss webhook URL <backend>/hooks/payment/amboss_amboss.
const amboss = getAmbossConfig()
if (amboss.enabled) {
  paymentProviders.push({ resolve: "./src/modules/amboss", id: "amboss", options: amboss })
}
if (MAKEPAY_ENABLED) {
  paymentProviders.push({
    resolve: "@makecrypto/medusa-plugin-makepay/providers/makepay",
    id: "makepay",
    options: makePayOptions,
  } as ModuleConfig)
}
if (paymentProviders.length) {
  modules.push({
    resolve: "@medusajs/medusa/payment",
    options: { providers: paymentProviders },
  })
}

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: REDIS_URL,
    workerMode: (process.env.MEDUSA_WORKER_MODE || "shared") as "shared" | "worker" | "server",
    http: {
      storeCors: process.env.STORE_CORS!,
      adminCors: process.env.ADMIN_CORS!,
      authCors: process.env.AUTH_CORS!,
      jwtSecret: process.env.JWT_SECRET,
      cookieSecret: process.env.COOKIE_SECRET,
      // A code sign-in lasts 30 days; customers can't use passwords.
      jwtExpiresIn: "30d",
      authMethodsPerActor: { user: ["emailpass"], customer: ["email-code"] },
    },
  },
  admin: {
    disable: process.env.DISABLE_MEDUSA_ADMIN === "true",
    backendUrl: process.env.MEDUSA_BACKEND_URL,
  },
  plugins: [
    {
      // Registers the Meilisearch admin page and /store/meilisearch/* routes.
      resolve: "@rokmohar/medusa-plugin-meilisearch",
      options: {},
    },
    ...(MAKEPAY_ENABLED ? [{ resolve: "@makecrypto/medusa-plugin-makepay", options: makePayOptions }] : []),
  ],
  modules,
})
