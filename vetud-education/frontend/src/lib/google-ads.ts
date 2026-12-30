import { cookielessAnalytics, LIVE_HOSTS } from "./analytics"

/**
 * Google Ads, used only to count book purchases that come from our ads (conversion action
 * "VETUD - Book purchase"). NEXT_PUBLIC_GOOGLE_ADS_ID overrides the tag ID; it's public anyway.
 *
 * Google's script loads on the live site only. On localhost and Vercel previews the calls still go
 * into window.dataLayer, so they can be checked, but nothing is sent and no test purchase is counted.
 *
 * The site has no cookie banner, so:
 * - ad personalisation (remarketing lists) is off for everyone: health topics can't be used for
 *   personalised ads, and we don't want them;
 * - browsers set to a European time zone (EEA, UK, Switzerland) or sending Global Privacy Control
 *   get no Google cookies; Google then counts their purchases without cookies (Consent Mode).
 */
export const GOOGLE_ADS_ID = (process.env.NEXT_PUBLIC_GOOGLE_ADS_ID || "AW-1063403339").trim()
const BOOK_PURCHASE = "5tX_CLmS0dYdEMv-iPsD"

/**
 * The owner's second Google tag (owner, 2026-12-30), for the Google Ads account AW-18565445353. It shares
 * gtag, the consent above and the single gtag("js") call with the tag above, so nothing on the page runs
 * twice: Google's own snippet for it would set up gtag and call gtag("js") a second time.
 */
export const GOOGLE_TAG_CONTAINER = "GTM-5KRXQ3HQ"
export const SECOND_ADS_ACCOUNT = "AW-18565445353"

type Gtag = (...args: unknown[]) => void

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: Gtag
  }
}

let started = false
const reported = new Set<string>()

/** Whether this browser gets no advertising cookies: a European time zone, or Global Privacy Control. */
export function noAdCookies() {
  const gpc = (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true
  return gpc || cookielessAnalytics()
}

/** Sets up gtag once (consent before anything else) and returns it. */
function googleTag(): Gtag | null {
  if (typeof window === "undefined" || !GOOGLE_ADS_ID) return null
  if (!window.gtag) {
    const dataLayer = (window.dataLayer = window.dataLayer ?? [])
    window.gtag = function gtag() {
      // gtag.js reads each entry as an Arguments object; an array would be ignored.
      // eslint-disable-next-line prefer-rest-params
      dataLayer.push(arguments)
    }
  }
  const gtag = window.gtag
  if (!started) {
    started = true
    const cookies = noAdCookies() ? "denied" : "granted"
    gtag("consent", "default", {
      ad_storage: cookies,
      ad_user_data: cookies,
      ad_personalization: "denied",
      analytics_storage: "denied",
    })
    if (cookies === "denied") gtag("set", "ads_data_redaction", true)
    gtag("js", new Date())
    gtag("config", GOOGLE_ADS_ID)
    if (LIVE_HOSTS.includes(window.location.hostname)) {
      for (const src of [
        `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GOOGLE_ADS_ID)}`,
        `https://www.googletagmanager.com/gtm.js?id=${GOOGLE_TAG_CONTAINER}`,
      ]) {
        if (document.querySelector(`script[src="${src}"]`)) continue
        const script = document.createElement("script")
        script.async = true
        script.src = src
        document.head.appendChild(script)
      }
    }
  }
  return gtag
}

/** The Google tag on every page, so the visit an ad brings in is linked to a later purchase. */
export function startGoogleAds() {
  googleTag()
}

/**
 * Counts a book purchase, only after our server has confirmed with Stripe that the Checkout Session
 * is paid. The session id is the transaction id, so Google counts each purchase once even when the
 * thank-you page is reloaded or opened again.
 */
export function reportBookPurchase(sessionId: string, value: number, currency: string) {
  if (!sessionId || reported.has(sessionId)) return
  const gtag = googleTag()
  if (!gtag) return
  reported.add(sessionId)
  gtag("event", "conversion", {
    send_to: `${GOOGLE_ADS_ID}/${BOOK_PURCHASE}`,
    value,
    currency,
    transaction_id: sessionId,
  })
  // The same sale for the second account, as the event "purchase": a conversion set to that event counts
  // each order once (the order reference), however often the thank-you page is opened.
  gtag("event", "purchase", {
    send_to: SECOND_ADS_ACCOUNT,
    value,
    currency,
    transaction_id: sessionId,
  })
}
