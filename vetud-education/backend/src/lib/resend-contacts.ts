import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { Resend } from "resend"

/**
 * The vetud.com email list, copied into Resend (Audience → Contacts) so the owner can mail it with
 * Resend Broadcasts (owner request 2026-11-28). The database stays the source of truth: confirmed
 * subscribers are in the segment below, and anyone who unsubscribes on vetud.com is taken out of it.
 * The shop's subscribers are in a different segment and never mixed with this one.
 */
export const RESEND_LIST_SEGMENT_ID = "4adda1b4-8e20-4d1e-8cbd-8119dd0952de"

/** Shown on each contact in Resend (property "source"), so the owner can see where they came from. */
export const RESEND_LIST_SOURCE = "vetud.com email list"

let client: Resend | null = null

/** Null without RESEND_API_KEY (local development): the list then stays in the database only. */
function resend() {
  const key = process.env.RESEND_API_KEY
  return key ? (client ??= new Resend(key)) : null
}

/**
 * Adds or updates a confirmed subscriber in Resend and puts them in the email-list segment; safe to
 * repeat. Resend's own "unsubscribed" flag (set by the unsubscribe link of a Resend broadcast) is kept,
 * except when `resubscribe` is true: the person has just confirmed a new sign-up themselves.
 * (Creating a contact that already exists would clear the flag, so existing contacts are updated.)
 */
export async function addListContact(email: string, locale: string, { resubscribe = false } = {}) {
  const api = resend()
  if (!api) return false
  const properties = { source: RESEND_LIST_SOURCE, language: locale }
  const updated = await api.contacts.update({ email, properties, ...(resubscribe ? { unsubscribed: false } : {}) })
  if (updated.error?.name === "not_found") {
    const created = await api.contacts.create({ email, properties, segments: [{ id: RESEND_LIST_SEGMENT_ID }] })
    if (created.error) throw new Error(`Resend refused contact ${email}: ${created.error.message}`)
    return true
  }
  if (updated.error) throw new Error(`Resend couldn't update contact ${email}: ${updated.error.message}`)
  const added = await api.contacts.segments.add({ email, segmentId: RESEND_LIST_SEGMENT_ID })
  if (added.error) throw new Error(`Resend couldn't add ${email} to the email list: ${added.error.message}`)
  return true
}

/** "source" on contacts first seen through the book, by the site where they started. */
export const RESEND_BOOK_SOURCE = { education: "vetud.com book", shop: "VETUD shop book" } as const

type BookContact = {
  /** False when they ask for the link or open the checkout, true once Stripe confirms the payment. */
  purchased: boolean
  locale?: string
  site?: string
  country?: string
}

/**
 * Keeps everyone who gives their address for the book as a Resend contact (owner request 2026-12-12),
 * with the property book_purchased: "false" before they pay, "true" after. Resend properties are text
 * or numbers, so the yes/no is text; empty means the person never went through the book.
 * A buyer is never set back to "false". An existing contact keeps its source, language, segments and
 * unsubscribe choice. They are never put in the email-list segment: they asked for the book, not the list.
 * The book has a segment of its own when RESEND_BOOK_SEGMENT_ID is set (the plan allows three segments,
 * all in use on 2026-12-16): leads and buyers go in it, told apart by book_purchased.
 */
export async function saveBookContact(email: string, { purchased, locale, site, country }: BookContact) {
  const api = resend()
  if (!api) return false
  const value = purchased ? "true" : "false"
  const found = await api.contacts.get({ email })
  if (found.error && found.error.name !== "not_found") {
    throw new Error(`Resend couldn't look up contact ${email}: ${found.error.message}`)
  }
  if (!found.data) {
    const source = site === "shop" ? RESEND_BOOK_SOURCE.shop : RESEND_BOOK_SOURCE.education
    const properties = {
      source,
      book_purchased: value,
      ...(locale ? { language: locale } : {}),
      ...(country ? { country } : {}),
    }
    const segment = bookSegmentId()
    const created = await api.contacts.create({
      email,
      properties,
      ...(segment ? { segments: [{ id: segment }] } : {}),
    })
    if (created.error) throw new Error(`Resend refused contact ${email}: ${created.error.message}`)
    return true
  }
  const current = found.data.properties?.book_purchased?.value
  if (current !== "true" && current !== value) {
    const updated = await api.contacts.update({ email, properties: { book_purchased: value } })
    if (updated.error) throw new Error(`Resend couldn't update contact ${email}: ${updated.error.message}`)
  }
  await addToBookSegment(api, email)
  return true
}

/** The Resend segment for book leads and buyers, or null while there isn't one. */
const bookSegmentId = () => process.env.RESEND_BOOK_SEGMENT_ID?.trim() || null

/** Puts an existing contact in the book segment. Safe to repeat; does nothing without the segment. */
async function addToBookSegment(api: Resend, email: string) {
  const segment = bookSegmentId()
  if (!segment) return
  const added = await api.contacts.segments.add({ email, segmentId: segment })
  if (added.error) throw new Error(`Resend couldn't add ${email} to the book segment: ${added.error.message}`)
}

/** saveBookContact for the book routes: never throws, so the order goes ahead; a failure is logged. */
export async function saveBookContactQuietly(scope: MedusaContainer, email: string, contact: BookContact) {
  try {
    await saveBookContact(email, contact)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    scope.resolve(ContainerRegistrationKeys.LOGGER).warn(`Book contact for ${email}: ${reason}`)
  }
}

/** Takes an address out of the email-list segment. A contact that isn't there (or in Resend) is fine. */
export async function removeListContact(email: string) {
  const api = resend()
  if (!api) return false
  const removed = await api.contacts.segments.remove({ email, segmentId: RESEND_LIST_SEGMENT_ID })
  if (removed.error && removed.error.name !== "not_found") {
    throw new Error(`Resend couldn't remove ${email} from the email list: ${removed.error.message}`)
  }
  return true
}
