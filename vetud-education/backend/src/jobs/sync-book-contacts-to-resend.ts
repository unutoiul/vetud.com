import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { saveBookContact } from "../lib/resend-contacts"
import { BOOK_CONTACT_MODULE } from "../modules/book-contact"
import type BookContactModuleService from "../modules/book-contact/service"

/** Resend allows 10 requests a second; each contact takes up to three, and emails need room too. */
const PAUSE_MS = 400
/** Each hourly run looks back a little more than an hour, so nothing falls between two runs. */
const LOOK_BACK_MS = 2 * 60 * 60 * 1000

let fullSyncDone = false
let running = false

/**
 * Makes sure Resend agrees with our book_contact table on who bought the book and who only started
 * (owner request 2026-12-30). The instant copy (lib/book-contacts.ts) is not retried when Resend fails;
 * this is. The first run after the server starts checks everyone, then only the last two hours.
 */
export default async function syncBookContactsToResend(container: MedusaContainer) {
  if (running || !process.env.RESEND_API_KEY) return
  running = true
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const service = container.resolve<BookContactModuleService>(BOOK_CONTACT_MODULE)
    const since = new Date(Date.now() - LOOK_BACK_MS)
    const people = await service.listBookContacts(fullSyncDone ? { updated_at: { $gte: since } } : {}, {
      select: ["email", "purchased", "locale", "site", "country"],
      take: null,
    })
    let failed = 0
    for (const { email, purchased, locale, site, country } of people) {
      try {
        await saveBookContact(email, { purchased, locale, site, country: country ?? undefined })
      } catch (error) {
        failed += 1
        logger.warn(error instanceof Error ? error.message : String(error))
      }
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
    }
    if (!fullSyncDone || people.length) {
      logger.info(
        `Book contacts → Resend: ${people.length - failed} of ${people.length} checked${fullSyncDone ? "" : " (everyone)"}`,
      )
    }
    if (!failed) fullSyncDone = true
  } finally {
    running = false
  }
}

export const config = {
  name: "sync-book-contacts-to-resend",
  schedule: "27 * * * *",
}
