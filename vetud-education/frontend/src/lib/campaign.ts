/**
 * Where this visit came from: the UTM tags on the link someone clicked (for example a TikTok bio link
 * ending ?utm_source=tiktok&utm_campaign=xmas_book), or an ad click, or a social app that sent them.
 *
 * It's remembered for the whole visit, so every page can be labelled in Clarity: visitors on a
 * European time zone are recorded without cookies, where each page counts as a visit of its own, and
 * book buyers leave for Stripe and come back to the thank-you page.
 *
 * Only the tag names are kept, never a click id or anything about the person, in sessionStorage,
 * which the browser clears when the tab is closed.
 */
const KEY = "vetud_visit_source"
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const

export type VisitSource = Partial<Record<(typeof UTM_KEYS)[number], string>>

/** Ad clicks the ad platforms mark with their own parameter (its value is never kept). */
const CLICK_IDS: [param: string, source: string, medium: string][] = [
  ["ttclid", "tiktok", "paid_social"],
  ["gclid", "google", "cpc"],
  ["msclkid", "bing", "cpc"],
  ["fbclid", "facebook", "social"],
]

/** Apps that send visitors without tags. */
const SOCIAL_SITES: [host: string, source: string][] = [
  ["tiktok.com", "tiktok"],
  ["facebook.com", "facebook"],
  ["instagram.com", "instagram"],
]

const clean = (value: string | null) => value?.trim().slice(0, 100) || undefined

function fromAddress(params: URLSearchParams): VisitSource | null {
  const tags: VisitSource = {}
  for (const key of UTM_KEYS) {
    const value = clean(params.get(key))
    if (value) tags[key] = value
  }
  if (!tags.utm_source) {
    const click = CLICK_IDS.find(([param]) => params.has(param))
    if (click) {
      tags.utm_source = click[1]
      tags.utm_medium ??= click[2]
    }
  }
  return tags.utm_source || tags.utm_campaign ? tags : null
}

function fromReferrer(referrer: string): VisitSource | null {
  try {
    const host = new URL(referrer).hostname
    const site = SOCIAL_SITES.find(([domain]) => host === domain || host.endsWith(`.${domain}`))
    return site ? { utm_source: site[1], utm_medium: "social" } : null
  } catch {
    return null
  }
}

function stored(): VisitSource | null {
  try {
    const value: unknown = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null")
    if (!value || typeof value !== "object") return null
    const tags: VisitSource = {}
    for (const key of UTM_KEYS) {
      const tag = (value as Record<string, unknown>)[key]
      if (typeof tag === "string" && tag) tags[key] = tag.slice(0, 100)
    }
    return Object.keys(tags).length ? tags : null
  } catch {
    return null
  }
}

/**
 * This visit's source: from the address or the referring app when the visitor has just arrived (which
 * replaces whatever was remembered), otherwise the one remembered earlier in the visit.
 */
export function visitSource(): VisitSource | null {
  const arrived = fromAddress(new URLSearchParams(window.location.search)) ?? fromReferrer(document.referrer)
  if (!arrived) return stored()
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(arrived))
  } catch {
    // Without browser storage only the first page is labelled.
  }
  return arrived
}
