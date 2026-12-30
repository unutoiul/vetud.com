import { Resend } from "resend"

/**
 * Newsletter subscribers copied into Resend (Audience → Contacts), so the owner can mail them with
 * Resend Broadcasts (owner request 2026-11-28). The shop's pop-up and the BeSlimNow pen page share one
 * segment (the plan allows three: this one, vetud.com's email list and the Holland press list); the
 * "source" property on each contact says where they signed up. The database stays the source of
 * truth: anyone who unsubscribes in the shop is taken out of the segment.
 */
export const RESEND_SHOP_SEGMENT_ID = "468cd6cc-2da6-47f0-ace9-3c69c8f4bc84"

/** The "source" property in Resend: where we first got the address. */
export const CONTACT_SOURCES = {
  shopPopup: "VETUD shop pop-up",
  shopCheckout: "VETUD shop checkout",
  shopAccount: "VETUD shop account",
  beslimnow: "BeSlimNow pen page",
} as const

let client: Resend | null = null

/** Null without RESEND_API_KEY (local development): subscribers then stay in the database only. */
function resend() {
  const key = process.env.RESEND_API_KEY
  return key ? (client ??= new Resend(key)) : null
}

type ContactOptions = {
  country?: string | null
  /** True for a sign-up the person just made: clears an earlier Resend unsubscribe. */
  resubscribe?: boolean
}

type Properties = Record<string, { value?: unknown } | undefined>

/** The contact's properties, or null when Resend doesn't have this address. */
async function contactProperties(api: Resend, email: string) {
  const found = await api.contacts.get({ email })
  if (found.error?.name === "not_found") return null
  if (found.error) throw new Error(`Resend couldn't look up contact ${email}: ${found.error.message}`)
  return (found.data?.properties ?? {}) as Properties
}

/**
 * Adds or updates a subscriber in Resend and puts them in the shop's segment; safe to repeat.
 * Someone Resend already knows (from the book, say) keeps the "source" they first came from.
 * Resend's own "unsubscribed" flag (set by the unsubscribe link of a Resend broadcast) is kept unless
 * `resubscribe` is true. (Creating a contact that already exists would clear the flag, so existing
 * contacts are updated instead.)
 */
export async function addShopContact(
  email: string,
  source: string,
  { country, resubscribe = false }: ContactOptions = {},
) {
  const api = resend()
  if (!api) return false
  const known = await contactProperties(api, email)
  const properties = {
    ...(known?.source?.value ? {} : { source }),
    ...(country ? { country: country.toUpperCase() } : {}),
  }
  if (!known) {
    const created = await api.contacts.create({ email, properties, segments: [{ id: RESEND_SHOP_SEGMENT_ID }] })
    if (created.error) throw new Error(`Resend refused contact ${email}: ${created.error.message}`)
    return true
  }
  if (Object.keys(properties).length || resubscribe) {
    const updated = await api.contacts.update({ email, properties, ...(resubscribe ? { unsubscribed: false } : {}) })
    if (updated.error) throw new Error(`Resend couldn't update contact ${email}: ${updated.error.message}`)
  }
  const added = await api.contacts.segments.add({ email, segmentId: RESEND_SHOP_SEGMENT_ID })
  if (added.error) throw new Error(`Resend couldn't add ${email} to the shop segment: ${added.error.message}`)
  return true
}

/**
 * Writes how far someone got in the shop on their Resend contact (owner request 2026-12-30): property
 * "shop_status" is "looking", "started", "ordered" or "paid". A new contact also gets its source and
 * country; one that exists keeps those, its segments and its unsubscribe choice. Nobody is put in the
 * subscribers' segment here: starting a checkout isn't signing up for offers. (A segment per status
 * isn't possible: the plan allows three and all three are in use.)
 */
export async function saveShopStatus(
  email: string,
  { status, source, country }: { status: string; source: string; country?: string | null },
) {
  const api = resend()
  if (!api) return false
  const known = await contactProperties(api, email)
  const properties = {
    ...(known?.shop_status?.value === status ? {} : { shop_status: status }),
    ...(known?.source?.value ? {} : { source }),
    ...(country && !known?.country?.value ? { country: country.toUpperCase() } : {}),
  }
  if (known && !Object.keys(properties).length) return true
  const saved = known
    ? await api.contacts.update({ email, properties })
    : await api.contacts.create({ email, properties })
  if (saved.error) throw new Error(`Resend couldn't save the shop status of ${email}: ${saved.error.message}`)
  return true
}

/** Takes an address out of the shop's segment. A contact that isn't there (or in Resend) is fine. */
export async function removeShopContact(email: string) {
  const api = resend()
  if (!api) return false
  const removed = await api.contacts.segments.remove({ email, segmentId: RESEND_SHOP_SEGMENT_ID })
  if (removed.error && removed.error.name !== "not_found") {
    throw new Error(`Resend couldn't remove ${email} from the shop segment: ${removed.error.message}`)
  }
  return true
}
