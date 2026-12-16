import { model } from "@medusajs/framework/utils"

/**
 * Someone who gave their email address to buy the PDF book on vetud.com (or from the shop's book pop-up),
 * and whether they have paid yet (owner request 2026-12-16). One row per address, kept up to date as they
 * go: asked for the link, opened the checkout, paid. Resend holds the same facts as contact properties
 * (see lib/resend-contacts.ts); this table is ours. It is not the email list: these people asked for the
 * book, not for mail, so nothing here is a consent to be mailed.
 */
const BookContact = model
  .define("book_contact", {
    id: model.id({ prefix: "bkc" }).primaryKey(),
    email: model.text(),
    // Where they started: vetud.com ("education") or the shop's pop-up.
    site: model.enum(["education", "shop"]).default("education"),
    locale: model.text().default("en"),
    country: model.text().nullable(),
    // Becomes true when Stripe confirms the payment, and never goes back.
    purchased: model.boolean().default(false),
    purchased_at: model.dateTime().nullable(),
    stripe_session_id: model.text().nullable(),
    // In the smallest unit of the currency (499 = $4.99), as Stripe reports it.
    amount: model.number().nullable(),
    currency: model.text().nullable(),
    requested_at: model.dateTime().nullable(),
    checkout_started_at: model.dateTime().nullable(),
  })
  .indexes([{ name: "IDX_book_contact_email", on: ["email"], unique: true, where: "deleted_at IS NULL" }])

export default BookContact
