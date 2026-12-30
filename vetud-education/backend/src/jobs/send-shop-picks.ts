import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { addShopSubscriber } from "../lib/resend-contacts"
import { BOOK_CONTACT_MODULE } from "../modules/book-contact"
import type BookContactModuleService from "../modules/book-contact/service"
import { EmailTemplates } from "../modules/resend/templates"
import { markShopEmailWorkflow } from "../workflows/shop-picks-email"

const MINUTE = 60 * 1000
/** Half an hour after they sign up, so it doesn't land on top of the email with the book's link. */
const SEND_AFTER_MS = 30 * MINUTE
/** A send that keeps failing (a mistyped address, say) is given up after two days. */
const GIVE_UP_AFTER_MS = 48 * 60 * MINUTE
/** Resend allows 10 requests a second; each person takes up to four, and other emails need room too. */
const PAUSE_MS = 500

let running = false

/**
 * The shop's best-known peptides (emails/templates/shop-picks.html), once per person, to people who ticked
 * "email me about the peptides at vetudpeptides.com" when they gave their address for the book (owner
 * request 2026-12-30). They also join the shop's subscribers in Resend. Anyone who has unsubscribed, here
 * or in Resend, gets nothing.
 */
export default async function sendShopPicks(container: MedusaContainer) {
  if (running || !process.env.RESEND_API_KEY) return
  running = true
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const service = container.resolve<BookContactModuleService>(BOOK_CONTACT_MODULE)
    const now = Date.now()
    const people = await service.listBookContacts(
      {
        shop_email_agreed_at: { $gte: new Date(now - GIVE_UP_AFTER_MS), $lte: new Date(now - SEND_AFTER_MS) },
        shop_email_sent_at: null,
        shop_email_stopped_at: null,
      },
      { select: ["email", "locale", "site", "country"], order: { shop_email_agreed_at: "ASC" }, take: 200 },
    )
    let sent = 0
    for (const { email, locale, site, country } of people) {
      try {
        const welcome = await addShopSubscriber(email, { locale, site, country: country ?? undefined })
        if (welcome) {
          // The same key every time: however often this runs, one address gets this email once.
          const key = `shop-picks:${email}`
          await container.resolve(Modules.NOTIFICATION).createNotifications({
            to: email,
            channel: "email",
            template: EmailTemplates.SHOP_PICKS,
            data: { locale },
            trigger_type: "book.shop_picks",
            idempotency_key: key,
            provider_data: { idempotency_key: key },
          })
          sent += 1
        }
        await markShopEmailWorkflow(container).run({ input: { email, event: welcome ? "sent" : "stopped" } })
      } catch (error) {
        logger.warn(`Shop email to ${email}: ${error instanceof Error ? error.message : String(error)}`)
      }
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
    }
    if (people.length) logger.info(`Shop email: sent to ${sent} of ${people.length} who agreed to it on the book form`)
  } finally {
    running = false
  }
}

export const config = {
  name: "send-shop-picks",
  schedule: "*/5 * * * *",
}
