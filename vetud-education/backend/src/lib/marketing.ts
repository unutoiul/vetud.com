import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

/**
 * vetud.com's marketing platforms, Brevo and Klaviyo (owner request 2026-12-01), so outside agencies
 * can run email campaigns and automations for the book. Resend still sends every email the site
 * itself sends (sign-in codes, the book link, receipts); this only copies people and what they did.
 *
 * vetud.com only. Book steps that came from the shop (site "shop") are never sent here, and neither is
 * anything else from the shop or BeSlimNow: both platforms ban peptide products by name, and the
 * agencies' accounts must stay about the book and the learning content.
 *
 * What is copied:
 * - Email-list subscribers who confirmed (double opt-in on vetud.com): added to the marketing list,
 *   so campaigns may go to them. Unsubscribing on vetud.com takes them out again.
 * - Book steps as events, on the person's profile: "Requested Book Link", "Started Book Checkout",
 *   "Bought Book". These people are NOT added to the marketing list; the agencies can use the
 *   events for reminders about the order they started, and invite them to the list.
 *
 * Settings (Railway → education backend → Variables). Each platform runs only when its key is set:
 * - BREVO_API_KEY (an API v3 key, xkeysib-…) and BREVO_LIST_ID (the number of the list in Contacts).
 * - KLAVIYO_PRIVATE_API_KEY (pk_…, with events, profiles, lists and subscriptions write access) and
 *   KLAVIYO_LIST_ID (the list's ID; make the list single opt-in, since vetud.com already confirmed).
 */

export const MARKETING_EVENTS = {
  bookRequested: "Requested Book Link",
  bookCheckout: "Started Book Checkout",
  bookBought: "Bought Book",
} as const

export type MarketingEvent = {
  email: string
  name: (typeof MARKETING_EVENTS)[keyof typeof MARKETING_EVENTS]
  properties: Record<string, string | number | boolean>
  /** For purchases: the amount in the currency's main unit (4.99) and its ISO code. */
  value?: { amount: number; currency: string }
  /** Repeats with the same id are recorded once (Klaviyo). */
  uniqueId?: string
}

/** Klaviyo API version these requests are written for. */
const KLAVIYO_REVISION = "2026-10-15"
const LIST_SOURCE = "vetud.com email list"

const env = (name: string) => process.env[name]?.trim() || undefined
const brevoKey = () => env("BREVO_API_KEY")
const klaviyoKey = () => env("KLAVIYO_PRIVATE_API_KEY")

/** True when at least one platform has a key. */
export const marketingEnabled = () => !!(brevoKey() || klaviyoKey())

async function call(platform: string, url: string, init: RequestInit, ok: (status: number) => boolean) {
  const response = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) })
  if (ok(response.status)) return response
  const body = (await response.text()).slice(0, 300)
  throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `${platform} ${init.method ?? "GET"} ${new URL(url).pathname} → ${response.status}: ${body}`)
}

// ---------- Brevo ----------

function brevo(path: string, body: unknown, ok = (status: number) => status >= 200 && status < 300) {
  return call(
    "Brevo",
    `https://api.brevo.com/v3${path}`,
    {
      method: "POST",
      headers: { "api-key": brevoKey()!, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(body),
    },
    ok,
  )
}

const brevoListId = () => {
  const id = Number(env("BREVO_LIST_ID"))
  return Number.isInteger(id) && id > 0 ? id : null
}

/** Creates the contact, or leaves an existing one as it is (updateEnabled), optionally in the list. */
const brevoContact = (email: string, listIds: number[] = []) =>
  brevo("/contacts", { email, updateEnabled: true, ...(listIds.length ? { listIds } : {}) })

async function brevoSubscribe(email: string) {
  const list = brevoListId()
  if (!list) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "BREVO_LIST_ID isn't set: Brevo contacts can't be added to the list.")
  await brevoContact(email, [list])
}

async function brevoUnsubscribe(email: string) {
  const list = brevoListId()
  if (!list) return
  // A contact who isn't in the list (or in Brevo) comes back as a failure in a 201, or as a 400: both fine.
  await brevo(`/contacts/lists/${list}/contacts/remove`, { emails: [email] }, (status) => status < 300 || status === 400)
}

async function brevoEvent(event: MarketingEvent) {
  // Brevo looks the contact up by email, so it is created first (without joining any list).
  await brevoContact(event.email)
  await brevo("/events", {
    event_name: event.name.replace(/\s+/g, "_").toLowerCase(),
    identifiers: { email_id: event.email },
    event_properties: { ...event.properties, ...(event.value ? { value: event.value.amount, currency: event.value.currency } : {}) },
  })
}

// ---------- Klaviyo ----------

function klaviyo(path: string, body: unknown) {
  return call(
    "Klaviyo",
    `https://a.klaviyo.com/api${path}`,
    {
      method: "POST",
      headers: {
        authorization: `Klaviyo-API-Key ${klaviyoKey()}`,
        revision: KLAVIYO_REVISION,
        accept: "application/vnd.api+json",
        "content-type": "application/vnd.api+json",
      },
      body: JSON.stringify({ data: body }),
    },
    (status) => status >= 200 && status < 300,
  )
}

const klaviyoList = () => {
  const id = env("KLAVIYO_LIST_ID")
  if (!id) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "KLAVIYO_LIST_ID isn't set: Klaviyo profiles can't be added to the list.")
  return { list: { data: { type: "list", id } } }
}

/**
 * Subscribes to email marketing and adds to the list. `consentedAt` (an earlier confirmation) marks
 * a catch-up import: Klaviyo records the original date and doesn't start "added to list" flows.
 */
function klaviyoSubscribe(email: string, consentedAt?: Date) {
  const marketing = { consent: "SUBSCRIBED", ...(consentedAt ? { consented_at: consentedAt.toISOString() } : {}) }
  return klaviyo("/profile-subscription-bulk-create-jobs", {
    type: "profile-subscription-bulk-create-job",
    attributes: {
      custom_source: LIST_SOURCE,
      historical_import: !!consentedAt,
      profiles: { data: [{ type: "profile", attributes: { email, subscriptions: { email: { marketing } } } }] },
    },
    relationships: klaviyoList(),
  })
}

/** Unsubscribes from email marketing. The account is vetud.com's only, so that is what they asked for. */
function klaviyoUnsubscribe(email: string) {
  return klaviyo("/profile-subscription-bulk-delete-jobs", {
    type: "profile-subscription-bulk-delete-job",
    attributes: {
      profiles: {
        data: [
          {
            type: "profile",
            attributes: { email, subscriptions: { email: { marketing: { consent: "UNSUBSCRIBED" } } } },
          },
        ],
      },
    },
    relationships: klaviyoList(),
  })
}

function klaviyoEvent(event: MarketingEvent) {
  return klaviyo("/events", {
    type: "event",
    attributes: {
      properties: event.properties,
      ...(event.value ? { value: event.value.amount, value_currency: event.value.currency.toUpperCase() } : {}),
      ...(event.uniqueId ? { unique_id: event.uniqueId } : {}),
      metric: { data: { type: "metric", attributes: { name: event.name } } },
      profile: { data: { type: "profile", attributes: { email: event.email } } },
    },
  })
}

// ---------- Both ----------

type Step = { platform: string; run: () => Promise<unknown> }

/** Runs each platform's step on its own; failures are returned, never thrown. */
async function each(steps: Step[]) {
  const results = await Promise.allSettled(steps.map((step) => step.run()))
  return results.flatMap((result, index) =>
    result.status === "rejected"
      ? [`${steps[index].platform}: ${result.reason instanceof Error ? result.reason.message : String(result.reason)}`]
      : [],
  )
}

const steps = (brevoRun: () => Promise<unknown>, klaviyoRun: () => Promise<unknown>): Step[] => [
  ...(brevoKey() ? [{ platform: "Brevo", run: brevoRun }] : []),
  ...(klaviyoKey() ? [{ platform: "Klaviyo", run: klaviyoRun }] : []),
]

/** Adds a confirmed subscriber to the marketing list on each platform. Returns the failures. */
export function marketingSubscribe(email: string, options: { consentedAt?: Date } = {}) {
  return each(steps(() => brevoSubscribe(email), () => klaviyoSubscribe(email, options.consentedAt)))
}

/** Takes an address out of the marketing list on each platform. Returns the failures. */
export function marketingUnsubscribe(email: string) {
  return each(steps(() => brevoUnsubscribe(email), () => klaviyoUnsubscribe(email)))
}

/**
 * Records a book step for vetud.com. Steps from the shop are ignored. Never throws: failures are
 * logged, and the visitor's request goes ahead regardless.
 */
export async function trackBookStep(
  scope: MedusaContainer,
  site: string | null | undefined,
  event: MarketingEvent,
) {
  if (site === "shop" || !marketingEnabled()) return
  const email = event.email.trim().toLowerCase()
  const failures = await each(steps(() => brevoEvent({ ...event, email }), () => klaviyoEvent({ ...event, email })))
  if (failures.length) {
    const logger = scope.resolve(ContainerRegistrationKeys.LOGGER)
    for (const failure of failures) logger.warn(`Marketing event "${event.name}" for ${email}: ${failure}`)
  }
}
