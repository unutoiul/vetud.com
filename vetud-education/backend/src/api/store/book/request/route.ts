import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { bookPageUrl, offerToken } from "../../../../lib/book"
import { bookOwnerAlert, repeatWindow, sendQuietly } from "../../../../lib/book-emails"
import { MARKETING_EVENTS, trackBookStep } from "../../../../lib/marketing"
import { trackBookContact } from "../../../../lib/book-contacts"
import { EmailTemplates } from "../../../../modules/resend/templates"
import type { StoreBookRequestBody } from "../validators"

/**
 * The pop-up's email address: we email them a link to the book's page on vetud.com, where they can
 * pay for it, and tell the owner. The answer carries the same link, so the shop's pop-up can take
 * them straight there (since 2026-12-02 the book is paid for on vetud.com only); it is the same
 * whatever the address, and gives nothing away: the page accepts a typed address anyway.
 */
export async function POST(req: MedusaRequest<StoreBookRequestBody>, res: MedusaResponse) {
  const { email, locale, site, country, shop_email: shopEmail } = req.validatedBody
  const address = email.trim().toLowerCase()
  const query = new URLSearchParams({ t: offerToken(address) }).toString()
  const buyUrl = `${bookPageUrl({ site, locale, country })}?${query}`
  // One email per address per 10 minutes: repeats share the idempotency key and aren't sent again.
  const key = `book-offer:${repeatWindow(address)}`
  await req.scope.resolve(Modules.NOTIFICATION).createNotifications({
    to: address,
    channel: "email",
    template: EmailTemplates.BOOK_OFFER,
    data: { buy_url: buyUrl },
    trigger_type: "book.requested",
    idempotency_key: key,
    provider_data: { idempotency_key: key },
  })
  await sendQuietly(req.scope, [
    bookOwnerAlert({ step: "requested", email: address, locale, site, country }, repeatWindow(address)),
  ])
  res.status(201).json({ success: true, url: buyUrl })

  // vetud.com only (see lib/marketing.ts); the link lets agencies' reminders take them back to pay.
  void trackBookStep(req.scope, site, {
    email: address,
    name: MARKETING_EVENTS.bookRequested,
    properties: { language: locale, book_url: buyUrl },
  })
  // Our book_contact row and a Resend contact with book_purchased "false" (owner requests 2026-12-12, 2026-12-16).
  // With the tick, a second email follows straight away: the shop's best-known peptides (lib/shop-picks.ts).
  void trackBookContact(req.scope, address, { step: "requested", locale, site, country, shopEmail })
}
