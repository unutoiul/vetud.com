import { LIVE_HOSTS } from "./analytics"
import { noAdCookies } from "./google-ads"

/**
 * Meta Pixel (Facebook and Instagram ads), page views only (owner, 2026-12-30).
 * NEXT_PUBLIC_META_PIXEL_ID overrides the pixel ID; it's public anyway.
 *
 * Meta's script loads on the live site only. On localhost and Vercel previews the calls still wait in
 * window.fbq.queue, so they can be checked, and nothing is sent.
 *
 * - The site has no cookie banner and the pixel has no cookieless mode, so browsers set to a European
 *   time zone (EEA, UK, Switzerland) or sending Global Privacy Control don't get it at all. That is
 *   also why Meta's <noscript> image is left out: it can't check either.
 * - autoConfig is off: by default the pixel also sends button clicks and page details.
 * - It sends the page's full address, and some of ours hold private codes: see canShare.
 */
export const META_PIXEL_ID = (process.env.NEXT_PUBLIC_META_PIXEL_ID || "1994032971570472").trim()

type Fbq = {
  (...args: unknown[]): void
  callMethod?: (...args: unknown[]) => void
  queue: unknown[]
  push: Fbq
  loaded: boolean
  version: string
  disablePushState: boolean
  allowDuplicatePageViews: boolean
}

declare global {
  interface Window {
    fbq?: Fbq
    _fbq?: Fbq
  }
}

const CAMPAIGN_PARAM = /^(utm_[a-z_]+|fbclid|gclid|gbraid|wbraid|msclkid|ttclid)$/

/**
 * Only addresses without parameters, or with campaign ones, may reach Meta. The others can hold
 * private codes: the buyer's address (/book?t=), the payment behind the download (/book/thank-you
 * ?session_id=), email-list links, or what someone searched for.
 */
function canShare(address: string) {
  try {
    return [...new URL(address).searchParams.keys()].every((key) => CAMPAIGN_PARAM.test(key))
  } catch {
    return false
  }
}

/** Meta also receives the previous page's address; another site's is cut down to its domain by browsers. */
const referrerCanBeShared = () =>
  !document.referrer.startsWith(`${window.location.origin}/`) || canShare(document.referrer)

/** Meta's base code: the queue first, then the script. */
function metaPixel(): Fbq {
  if (window.fbq) return window.fbq
  const fbq = function () {
    // fbevents.js reads each queued call as an Arguments object.
    // eslint-disable-next-line prefer-rest-params
    const args = arguments as unknown as unknown[]
    if (fbq.callMethod) fbq.callMethod(...args)
    else fbq.queue.push(args)
  } as Fbq
  fbq.push = fbq
  fbq.loaded = true
  fbq.version = "2.0"
  fbq.queue = []
  // Otherwise the pixel reports every address change itself, private codes included. We report each page
  // instead, and without the second setting Meta's script drops every page view after the first.
  fbq.disablePushState = true
  fbq.allowDuplicatePageViews = true
  window.fbq = fbq
  window._fbq ??= fbq
  fbq("set", "autoConfig", false, META_PIXEL_ID)
  fbq("init", META_PIXEL_ID)
  if (LIVE_HOSTS.includes(window.location.hostname)) {
    const script = document.createElement("script")
    script.async = true
    script.src = "https://connect.facebook.net/en_US/fbevents.js"
    document.head.appendChild(script)
  }
  return fbq
}

let lastPage: string | null = null

/** Tells Meta about the page now open, once per visit to it. */
export function trackMetaPageView() {
  const page = window.location.pathname
  if (!META_PIXEL_ID || page === lastPage || noAdCookies()) return
  if (!canShare(window.location.href) || !referrerCanBeShared()) return
  lastPage = page
  metaPixel()("track", "PageView")
}
