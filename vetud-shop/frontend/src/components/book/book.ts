/**
 * The $4.99 PDF book, the same one vetud.com sells (owner request 2026-11-29). The steps:
 * 1. The pop-up takes an email address and says to check the inbox.
 * 2. That email links to the book's page in the shop, /<country>/book?t=…, where the visitor pays
 *    with Stripe Checkout.
 * 3. Stripe brings them back to /<country>/book/thank-you, and the download link comes by email.
 * The shop has no download button. vetud.com's backend runs all of this; the shop's /api/book routes
 * pass each step on to it (app/api/book). The price itself is set in that backend.
 */
export const BOOK = {
  title: "Peptides: The Complete Guide",
  price: "$4.99",
  cover: "/images/book/peptides-the-complete-guide.jpg",
  width: 1086,
  height: 1448,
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

/** Step 1: email the visitor the link to the book's page. */
export async function requestBook(input: { email: string; countryCode: string; locale: string; website?: string }) {
  const result = await call<{ success: boolean }>("request", {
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
}

/** The address in the email link's token, or null when the link is invalid or has expired. */
export async function bookOfferEmail(token: string) {
  const { email } = await call<{ email: string | null }>(`offer?${new URLSearchParams({ token })}`)
  return email
}

/** Step 2: the address of Stripe's payment page, for the email link's token or a typed address. */
export async function startBookCheckout(input: {
  token?: string
  email?: string
  countryCode: string
  locale: string
  website?: string
}) {
  const { url } = await call<{ url: string | null }>("checkout", {
    method: "POST",
    body: JSON.stringify({
      locale: emailLocale(input.locale),
      country: pageCountry(input.countryCode),
      ...(input.token ? { token: input.token } : { email: input.email?.trim() }),
      ...(input.website ? { website: input.website } : {}),
    }),
  })
  if (!url) throw new Error("Stripe returned no checkout page")
  return url
}

/** Step 3: whether the payment went through, for the thank-you page. */
export async function bookOrder(sessionId: string) {
  const order = await call<{ paid: boolean; email: string | null }>(
    `order?${new URLSearchParams({ session_id: sessionId })}`,
  )
  if (order.paid) remember("bought")
  return order
}
