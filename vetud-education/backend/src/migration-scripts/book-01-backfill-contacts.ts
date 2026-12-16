import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { BOOK, buyerEmail, isPaidBookSession, stripe } from "../lib/book"
import { type BookEvent } from "../lib/book-contacts"
import { recordBookContactWorkflow } from "../workflows/record-book-contact"
import { EmailTemplates } from "../modules/resend/templates"

/**
 * Runs once on deploy (owner's request, 2026-12-16): fills the new book_contact table with everyone who
 * already went through the book, so the table is complete from day one.
 * - Every book email we sent ("asked for the link") comes from the notification log.
 * - Every Stripe Checkout for the book: opened (not paid) or paid, with the amount and session.
 * Their Resend contacts already exist (lib/resend-contacts.ts), so only the database is written. Events
 * go in oldest first, so "asked first" and "paid" come out right; running it twice changes nothing.
 */
export default async function backfillBookContacts({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const events: { email: string; event: BookEvent }[] = []

  const notifications = await container
    .resolve(Modules.NOTIFICATION)
    .listNotifications({ template: EmailTemplates.BOOK_OFFER }, { take: null })
  for (const notification of notifications) {
    if (!notification.to) continue
    events.push({
      email: notification.to,
      event: { step: "requested", at: new Date(notification.created_at as unknown as string) },
    })
  }

  if (process.env.STRIPE_SECRET_KEY) {
    for await (const session of stripe().checkout.sessions.list({ limit: 100 })) {
      if (session.metadata?.product !== BOOK.id) continue
      const email = buyerEmail(session) ?? session.customer_email
      if (!email) continue
      const meta = { locale: session.metadata?.locale, site: session.metadata?.site, country: session.metadata?.country }
      const at = new Date(session.created * 1000)
      events.push({ email, event: { step: "checkout", at, ...meta } })
      if (isPaidBookSession(session))
        events.push({
          email,
          event: {
            step: "paid",
            at,
            ...meta,
            sessionId: session.id,
            amount: session.amount_total,
            currency: session.currency,
          },
        })
    }
  } else {
    logger.warn("Book contacts: STRIPE_SECRET_KEY isn't set, so Stripe checkouts were not backfilled.")
  }

  events.sort((a, b) => (a.event.at?.getTime() ?? 0) - (b.event.at?.getTime() ?? 0))
  for (const { email, event } of events) {
    await recordBookContactWorkflow(container).run({ input: { email: email.trim().toLowerCase(), event } })
  }
  logger.info(`Book contacts: backfilled from ${events.length} past book steps.`)
}
