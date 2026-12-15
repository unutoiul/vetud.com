import { educationHref } from "@/lib/config"

/**
 * The $4.99 PDF book, the same one vetud.com sells (owner request 2026-11-29). Since 2026-12-02 it is
 * paid for on vetud.com only (owner): the shop shows the same page and pop-up, and sends buyers there.
 * 1. The pop-up takes an email address: vetud.com's backend emails a link to vetud.com's book page,
 *    and the pop-up takes the visitor straight to that page, their address already filled in.
 * 2. The shop's /<country>/book page is vetud.com's page; its button opens vetud.com's (with the
 *    token of an older emailed link, ?t=…, passed along).
 * 3. Stripe, the thank-you page and the download link are all vetud.com's.
 * The shop's /api/book routes pass the steps on to that backend (app/api/book). /<country>/book/thank-you
 * stays for payments started in the shop before the change.
 */
export const BOOK = {
  title: "Peptides: The Complete Guide",
  price: "$4.99",
  cover: "/images/book/peptides-the-complete-guide.jpg",
  width: 1086,
  height: 1448,
  /** The cover photo with its background cut away (transparent WebP), shown floating with a drop shadow. */
  cutout: { src: "/images/book/peptides-the-complete-guide-v2-cutout.webp", width: 1022, height: 1406 },
  /** The book in the lab, as on vetud.com: the page's picture and the sharper copy its zoom opens. */
  scene: {
    preview: "/images/book/peptides-guide-in-the-lab-v2.webp",
    detail: "/images/book/peptides-guide-in-the-lab-v2-detail.webp",
    width: 2574,
    height: 1716,
  },
}

/** Set once this browser has asked for (or bought) the book, so the pop-up doesn't offer it again. */
const BOOK_KEY = "vetud_shop_book"

export function bookHandledInBrowser() {
  try {
    const value = window.localStorage.getItem(BOOK_KEY)
    return value === "requested" || value === "bought"
  } catch {
    return false
  }
}

function remember(value: "requested" | "bought") {
  try {
    window.localStorage.setItem(BOOK_KEY, value)
  } catch {
    // Everything still works without browser storage.
  }
}

/** The languages vetud.com's emails come in; any other shop language gets English. */
const EMAIL_LOCALES = ["en", "es", "pt", "fr", "de", "it", "nl", "pl"]
const emailLocale = (locale: string) => {
  const language = locale.slice(0, 2).toLowerCase()
  return EMAIL_LOCALES.includes(language) ? language : "en"
}

/** The country in the shop's page addresses (/us/…), which the emailed links and Stripe come back to. */
const pageCountry = (countryCode: string) => countryCode.slice(0, 2).toLowerCase()

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/book/${path}`, {
    ...init,
    headers: init?.body ? { "Content-Type": "application/json" } : undefined,
    cache: "no-store",
  })
  if (!response.ok) throw new Error(`Book request failed (${response.status})`)
  return (await response.json()) as T
}

/** The book's page on vetud.com, where it is paid for; `token` fills in the address there. */
export function vetudBookUrl(token?: string) {
  return educationHref(`/book${token ? `?${new URLSearchParams({ t: token })}` : ""}`)
}

/** The token in the backend's link; the page address itself is always built here, never taken from the answer. */
function linkToken(url: unknown) {
  try {
    return typeof url === "string" ? (new URL(url).searchParams.get("t") ?? undefined) : undefined
  } catch {
    return undefined
  }
}

/**
 * Step 1: email the visitor the link to vetud.com's book page. Returns that page's address, with
 * their email address in its token, or the plain page if the backend didn't give one.
 */
export async function requestBook(input: { email: string; countryCode: string; locale: string; website?: string }) {
  const result = await call<{ success: boolean; url?: string }>("request", {
    method: "POST",
    body: JSON.stringify({
      email: input.email.trim(),
      locale: emailLocale(input.locale),
      country: pageCountry(input.countryCode),
      ...(input.website ? { website: input.website } : {}),
    }),
  })
  if (result.success !== true) throw new Error("The book link was not sent")
  remember("requested")
  return vetudBookUrl(linkToken(result.url))
}

/** Whether the payment went through, for the thank-you page of payments started in the shop before 2026-12-02. */
export async function bookOrder(sessionId: string) {
  const order = await call<{ paid: boolean; email: string | null }>(
    `order?${new URLSearchParams({ session_id: sessionId })}`,
  )
  if (order.paid) remember("bought")
  return order
}
