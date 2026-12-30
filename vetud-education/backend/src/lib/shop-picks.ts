import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { BOOK_CONTACT_MODULE } from "../modules/book-contact"
import type BookContactModuleService from "../modules/book-contact/service"
import { EmailTemplates } from "../modules/resend/templates"
import { markShopEmailWorkflow } from "../workflows/shop-picks-email"
import { addShopSubscriber } from "./resend-contacts"

/**
 * The shop's best-known peptides (vetud-education/emails/templates/shop-picks.html, every link to
 * vetudpeptides.com), once per person, to people who ticked "email me about the peptides at
 * vetudpeptides.com" when they gave their address for the book. They also join the shop's subscribers in
 * Resend. Anyone who didn't tick it, already got it or has unsubscribed, here or in Resend, gets nothing.
 * Never throws: a failure is logged and jobs/send-shop-picks.ts tries again. True when it was sent.
 */
export async function sendShopPicks(container: MedusaContainer, email: string) {
  // Without a key nothing can be sent, and nobody may be marked as unsubscribed for it.
  if (!process.env.RESEND_API_KEY) return false
  const address = email.trim().toLowerCase()
  try {
    const service = container.resolve<BookContactModuleService>(BOOK_CONTACT_MODULE)
    const [contact] = await service.listBookContacts({ email: address })
    if (!contact?.shop_email_agreed_at || contact.shop_email_sent_at || contact.shop_email_stopped_at) return false
    const { locale, site, country } = contact
    const welcome = await addShopSubscriber(address, { locale, site, country: country ?? undefined })
    if (welcome) {
      await container.resolve(Modules.NOTIFICATION).createNotifications({
        to: address,
        channel: "email",
        template: EmailTemplates.SHOP_PICKS,
        data: { locale },
        trigger_type: "book.shop_picks",
        // Resend's key only: two sends for one address within 24 hours arrive as one email, and after that
        // shop_email_sent_at stops it. Medusa's own idempotency_key is left out on purpose: sending a failed
        // notification again under the same key delivers it, then throws "Notification … not found"
        // (2.21.2, seen 2026-12-30), so the person would never be marked as sent.
        provider_data: { idempotency_key: `shop-picks:${address}` },
      })
    }
    await markShopEmailWorkflow(container).run({ input: { email: address, event: welcome ? "sent" : "stopped" } })
    return welcome
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    container.resolve(ContainerRegistrationKeys.LOGGER).warn(`Shop email to ${address}: ${reason}`)
    return false
  }
}
