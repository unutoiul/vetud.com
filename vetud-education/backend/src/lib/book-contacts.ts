import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { recordBookContactWorkflow } from "../workflows/record-book-contact"
import { saveBookContactQuietly } from "./resend-contacts"
import { sendShopPicks } from "./shop-picks"

/** The steps of buying the book, in the order they happen. */
export type BookStep = "requested" | "checkout" | "paid"

export type BookEvent = {
  step: BookStep
  /** When it happened; now unless an old event is being filled in. */
  at?: Date
  locale?: string
  site?: string
  country?: string | null
  /** The paid Checkout Session, for "paid". */
  sessionId?: string
  amount?: number | null
  currency?: string | null
  /** They left the form with "email me about the shop's peptides" ticked. */
  shopEmail?: boolean
}

/** The columns of a book_contact row that the rules below read. */
export type BookContactRow = {
  site: "education" | "shop"
  locale: string
  country: string | null
  purchased: boolean
  purchased_at: Date | string | null
  stripe_session_id: string | null
  amount: number | null
  currency: string | null
  requested_at: Date | string | null
  checkout_started_at: Date | string | null
  shop_email_agreed_at: Date | string | null
}

const time = (value: Date | string | null | undefined) => (value ? new Date(value) : null)
const later = (a: Date | string | null | undefined, b: Date) => (a && new Date(a) > b ? new Date(a) : b)

/**
 * What the row looks like after this event. Where they started (site, locale, country) is kept from the
 * first time, only filling in what was missing. "requested" and "checkout" never touch a paid row's
 * payment; "paid" sets it once and never goes back (a second payment for the same address keeps the first).
 */
export function bookContactValues(existing: BookContactRow | null | undefined, event: BookEvent) {
  const at = event.at ?? new Date()
  const site: "education" | "shop" = existing?.site ?? (event.site === "shop" ? "shop" : "education")
  const values = {
    site,
    locale: existing?.locale ?? event.locale ?? "en",
    country: existing?.country ?? event.country?.toUpperCase() ?? null,
    purchased: existing?.purchased ?? false,
    purchased_at: time(existing?.purchased_at),
    stripe_session_id: existing?.stripe_session_id ?? null,
    amount: existing?.amount ?? null,
    currency: existing?.currency ?? null,
    requested_at: time(existing?.requested_at),
    checkout_started_at: time(existing?.checkout_started_at),
    // The first yes counts. Leaving the box empty a second time doesn't take it back; unsubscribing does.
    shop_email_agreed_at: time(existing?.shop_email_agreed_at) ?? (event.shopEmail ? at : null),
  }
  if (event.step === "requested") {
    // The first time they asked is the one that counts.
    values.requested_at = existing?.requested_at ? new Date(existing.requested_at) : at
  } else if (event.step === "checkout") {
    values.checkout_started_at = later(existing?.checkout_started_at, at)
  } else if (!values.purchased) {
    values.purchased = true
    values.purchased_at = at
    values.stripe_session_id = event.sessionId ?? null
    values.amount = event.amount ?? null
    values.currency = event.currency ?? null
  }
  return values
}

/**
 * Writes the step to our own database, never throws: the order goes ahead even if this fails, and the
 * failure is logged. Awaited by the Stripe webhook so a sale is on record before it answers.
 */
export async function recordBookContactQuietly(scope: MedusaContainer, email: string, event: BookEvent) {
  try {
    await recordBookContactWorkflow(scope).run({ input: { email: email.trim().toLowerCase(), event } })
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    scope.resolve(ContainerRegistrationKeys.LOGGER).warn(`Book contact (database) for ${email}: ${reason}`)
  }
}

/**
 * The step in our database and in Resend (book_purchased, source, buyers' segment), then, for someone who
 * ticked the box, the shop's email: the routes call this after the book's own email. Never throws.
 */
export async function trackBookContact(scope: MedusaContainer, email: string, event: BookEvent) {
  await recordBookContactQuietly(scope, email, event)
  await saveBookContactQuietly(scope, email, {
    purchased: event.step === "paid",
    locale: event.locale,
    site: event.site,
    country: event.country ?? undefined,
  })
  if (event.shopEmail) await sendShopPicks(scope, email)
}
