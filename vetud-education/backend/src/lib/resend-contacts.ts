import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { Resend } from "resend"

/**
 * The vetud.com email list, copied into Resend (Audience → Contacts) so the owner can mail it with
 * Resend Broadcasts (owner request 2026-11-28). The database stays the source of truth: confirmed
 * subscribers are in the segment below, and anyone who unsubscribes on vetud.com is taken out of it.
 * The shop's subscribers are in a different segment and never mixed with this one.
 */
export const RESEND_LIST_SEGMENT_ID = "e40e1bd5-d35e-4f88-924d-8ff303bbc4f1"

/** Shown on each contact in Resend (property "source"), so the owner can see where they came from. */
export const RESEND_LIST_SOURCE = "vetud.com email list"

let client: Resend | null = null

/** Null without RESEND_API_KEY (local development): the list then stays in the database only. */
function resend() {
  const key = process.env.RESEND_API_KEY
  return key ? (client ??= new Resend(key)) : null
}

/** The contact, or null when Resend doesn't have this address. */
async function findContact(api: Resend, email: string) {
  const found = await api.contacts.get({ email })
  if (found.error?.name === "not_found") return null
  if (found.error) throw new Error(`Resend couldn't look up contact ${email}: ${found.error.message}`)
  return found.data
}

/** The contact's properties, or null when Resend doesn't have this address. */
async function contactProperties(api: Resend, email: string) {
  const contact = await findContact(api, email)
  return contact && ((contact.properties ?? {}) as Record<string, { value?: unknown } | undefined>)
}

/**
 * Adds or updates a confirmed subscriber in Resend and puts them in the email-list segment; safe to
 * repeat. Someone Resend already knows (from the book, say) keeps the "source" they first came from.
 * Resend's own "unsubscribed" flag (set by the unsubscribe link of a Resend broadcast) is kept,
 * except when `resubscribe` is true: the person has just confirmed a new sign-up themselves.
 * (Creating a contact that already exists would clear the flag, so existing contacts are updated.)
 */
export async function addListContact(email: string, locale: string, { resubscribe = false } = {}) {
  const api = resend()
  if (!api) return false
  const known = await contactProperties(api, email)
  const properties = { ...(known?.source?.value ? {} : { source: RESEND_LIST_SOURCE }), language: locale }
  if (!known) {
    const created = await api.contacts.create({ email, properties, segments: [{ id: RESEND_LIST_SEGMENT_ID }] })
    if (created.error) throw new Error(`Resend refused contact ${email}: ${created.error.message}`)
    return true
  }
  const updated = await api.contacts.update({ email, properties, ...(resubscribe ? { unsubscribed: false } : {}) })
  if (updated.error) throw new Error(`Resend couldn't update contact ${email}: ${updated.error.message}`)
  const added = await api.contacts.segments.add({ email, segmentId: RESEND_LIST_SEGMENT_ID })
  if (added.error) throw new Error(`Resend couldn't add ${email} to the email list: ${added.error.message}`)
  return true
}

/** The segment "Peptides - The Complete Guide - Ordered": everyone who paid for the book. */
export const RESEND_BOOK_BUYERS_SEGMENT_ID = "34af9296-da0f-4a89-b38a-a6a59bd021ba"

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
 * Buyers are also put in the buyers' segment (2026-12-30). People who haven't paid are in no segment, only
 * told apart by book_purchased "false": the plan allows three segments and all three are in use.
 */
export async function saveBookContact(email: string, { purchased, locale, site, country }: BookContact) {
  const api = resend()
  if (!api) return false
  const value = purchased ? "true" : "false"
  const known = await contactProperties(api, email)
  if (!known) {
    const source = site === "shop" ? RESEND_BOOK_SOURCE.shop : RESEND_BOOK_SOURCE.education
    const properties = {
      source,
      book_purchased: value,
      ...(locale ? { language: locale } : {}),
      ...(country ? { country } : {}),
    }
    const created = await api.contacts.create({
      email,
      properties,
      ...(purchased ? { segments: [{ id: RESEND_BOOK_BUYERS_SEGMENT_ID }] } : {}),
    })
    if (created.error) throw new Error(`Resend refused contact ${email}: ${created.error.message}`)
    return true
  }
  const current = known.book_purchased?.value
  if (current !== "true" && current !== value) {
    const updated = await api.contacts.update({ email, properties: { book_purchased: value } })
    if (updated.error) throw new Error(`Resend couldn't update contact ${email}: ${updated.error.message}`)
  }
  if (purchased) {
    const added = await api.contacts.segments.add({ email, segmentId: RESEND_BOOK_BUYERS_SEGMENT_ID })
    if (added.error) throw new Error(`Resend couldn't add ${email} to the book buyers: ${added.error.message}`)
  }
  return true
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

/** The segment "VETUD Shop + BeSlimNow subscribers"; the shop's backend fills it with its own subscribers. */
export const RESEND_SHOP_SEGMENT_ID = "468cd6cc-2da6-47f0-ace9-3c69c8f4bc84"

/**
 * Someone who agreed on the book form to emails about the shop's peptides joins the shop's subscribers.
 * False when they have unsubscribed in Resend before: they stay out, and must not be mailed.
 */
export async function addShopSubscriber(email: string, contact: Omit<BookContact, "purchased">) {
  const api = resend()
  if (!api) return false
  const known = await findContact(api, email)
  if (known?.unsubscribed) return false
  if (!known) await saveBookContact(email, { ...contact, purchased: false })
  const added = await api.contacts.segments.add({ email, segmentId: RESEND_SHOP_SEGMENT_ID })
  if (added.error) throw new Error(`Resend couldn't add ${email} to the shop's subscribers: ${added.error.message}`)
  return true
}

/** Marks a contact unsubscribed, so no Resend broadcast reaches them. One Resend doesn't know is fine. */
export async function stopContact(email: string) {
  const api = resend()
  if (!api) return false
  const stopped = await api.contacts.update({ email, unsubscribed: true })
  if (stopped.error && stopped.error.name !== "not_found")
    throw new Error(`Resend couldn't unsubscribe ${email}: ${stopped.error.message}`)
  return true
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
