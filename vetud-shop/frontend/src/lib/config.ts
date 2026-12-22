import countryRules from "../i18n/countries.json"

export const MEDUSA_BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000"

export const MEDUSA_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""

/**
 * The education site (guides, news, videos and the community). Since 2026-11-11 it is a separate
 * site and the shop only links to it.
 */
export const EDUCATION_URL = (process.env.NEXT_PUBLIC_EDUCATION_URL || "https://www.vetud.com").replace(/\/$/, "")

/** The shop's public address (www.pep.company from 2026-11-11, www.vetudpeptides.com since 2026-11-24). */
const SHOP_URL = "https://www.vetudpeptides.com"
const hostOf = (url: string) => {
  try {
    return new URL(url).host.replace(/^www\./, "")
  } catch {
    return ""
  }
}
const configuredBaseUrl = (process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:8000").replace(/\/$/, "")

/**
 * The shop's own address, used for canonical URLs, the sitemap and robots.txt. An old
 * NEXT_PUBLIC_BASE_URL that still names the education site's domain is replaced by the shop's,
 * so the shop never tells search engines that its pages live on vetud.com.
 */
export const BASE_URL = hostOf(configuredBaseUrl) === hostOf(EDUCATION_URL) ? SHOP_URL : configuredBaseUrl

/** Shown when a page is shared or listed without a picture of its own (1200 × 630). */
export const SHARE_IMAGE = { url: `${BASE_URL}/images/og-default.jpg`, width: 1200, height: 630, alt: "VETUD" }

/** A page on the education site, which is in English for now: educationHref("/learn/bpc-157"). */
export const educationHref = (path = "") => `${EDUCATION_URL}/en${path}`

export const DEFAULT_COUNTRY = (process.env.NEXT_PUBLIC_DEFAULT_COUNTRY || "us").toLowerCase()

/**
 * The countries we sell to: every country with address rules in i18n/countries.json (since
 * 2026-11-05 Europe, the US, Canada and Australia). Every other country and region in Medusa is
 * hidden from the storefront (country selector, checkout, URLs and the geo redirect). Override with
 * NEXT_PUBLIC_SUPPORTED_COUNTRIES (comma-separated ISO codes). Each country must belong to a Medusa region.
 */
export const SUPPORTED_COUNTRIES = (process.env.NEXT_PUBLIC_SUPPORTED_COUNTRIES || Object.keys(countryRules).join(","))
  .split(",")
  .map((code) => code.trim().toLowerCase())
  .filter(Boolean)

/**
 * Countries whose pages are built ahead of time. The others (most of Europe) render the first time
 * they're visited and are cached from then on, which keeps builds to about a thousand pages.
 */
export const PRERENDERED_COUNTRIES = ["us", "gb", "de", "fr", "nl", "ca", "au"]

/** Used before Medusa answers (proxy fallback, build-time params). */
export const FALLBACK_COUNTRIES = SUPPORTED_COUNTRIES

/**
 * The WhatsApp button in the corner of every page (owner, 2026-12-08). `number` is the full number
 * with country code (spaces are only for show); `greeting` starts the message, so the owner can see
 * which site it came from. Leave `number` empty to hide the button.
 */
export const WHATSAPP = {
  number: "+44 7846 588560",
  greeting: "Hi Vetud Peptides!",
}

/** The chat link: opens WhatsApp (app or web) with the greeting typed in. */
export const whatsappHref = () =>
  `https://wa.me/${WHATSAPP.number.replace(/\D/g, "")}?${new URLSearchParams({ text: WHATSAPP.greeting })}`

/**
 * Telegram (owner, 2026-12-23): the username without "@", shown on the contact page and in the
 * footer. Leave it empty to hide both.
 */
export const TELEGRAM = { username: "vetud_peptides" }

/** The chat link: opens the Telegram app (or web) on the account. */
export const telegramHref = () => `https://t.me/${TELEGRAM.username.replace(/^@/, "")}`

/** Bank details under the Wise QR code, never the template's placeholder (IBAN XX00…). */
const bankDetails = process.env.NEXT_PUBLIC_PAYMENT_BANK_DETAILS?.trim() || ""
export const PAYMENT_BANK_DETAILS = /X{4}|XX00|\.\.\./.test(bankDetails) ? "" : bankDetails

/**
 * Paying by Wise (owner, 2026-12-23): the bank-transfer option shows the owner's Wise QR code and
 * link, and the buyer uploads the receipt after ordering. Only the QR code and the link are shown,
 * never the owner's name. The QR pictures in public/payments/ encode `payUrl`: a new link needs new
 * pictures (and WISE_PAY_URL on the backend, for the emails).
 */
export const WISE = {
  payUrl: "https://wise.com/pay/me/lucasf1753",
  label: "wise.com/pay/me/lucasf1753",
  qr: "/payments/wise-qr.svg",
  logo: "/payments/wise-logo.svg",
}

export const SITE = {
  name: "Vetud Peptides",
  shortName: "Vetud",
  email: "contact@vetud.com",
  description:
    "Research-grade peptides with lot-level documentation. Precise information, traceable batches and responsive support for laboratory research.",
  // The body of the research-use notice on research products. Keep this wording exact.
  ruoNotice:
    "All products sold on this website are intended for research and identification purposes only. These products are not intended for human dosing, injection, or ingestion.",
  // The research-use notice on research products (page and card) unless a product sets its own
  // notice in metadata (see readProductNotice). Keep this wording exact.
  productDisclaimer: "All Products listed on this site are for research purposes only",
  // Site-wide statements (footer, homepage): since 2026-11-09 the shop also sells cosmetics.
  siteNotice:
    "Research peptides on this site are intended for laboratory research and identification only. They are not intended for human dosing, injection, or ingestion. Cosmetic products are labelled as such and are for external use on the skin only.",
}
