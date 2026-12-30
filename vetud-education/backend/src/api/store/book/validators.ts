import { z } from "@medusajs/framework/zod"
import { LIST_LOCALES } from "../../../lib/email-list"
import { BOOK_SITES, CHECKOUT_SESSION_ID } from "../../../lib/book"

const Email = z.string().trim().max(254).pipe(z.email())

/** Which site sold it (vetud.com or the shop) and, for the shop, the country in its page addresses. */
const Site = {
  site: z.enum(BOOK_SITES).default("education"),
  country: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z]{2}$/)
    .optional(),
}

/** The optional tick on both forms: they agree to emails about the shop's peptides. */
const ShopEmail = { shop_email: z.boolean().default(false) }

/** The pop-up: the visitor's email address, to send them the link to the book's page. */
export const StoreBookRequestSchema = z.object({
  email: Email,
  locale: z.enum(LIST_LOCALES).default("en"),
  ...Site,
  ...ShopEmail,
  // Honeypot: real visitors never see or fill this field.
  website: z.string().max(0).optional(),
})

/** The book's page: pay with the token from the email link, or with an address typed on the page. */
export const StoreBookCheckoutSchema = z
  .object({
    token: z.string().trim().max(600).optional(),
    email: Email.optional(),
    locale: z.enum(LIST_LOCALES).default("en"),
    ...Site,
    ...ShopEmail,
    website: z.string().max(0).optional(),
  })
  .refine((body) => body.token || body.email, { message: "An email address is needed." })

export const StoreBookOfferQuery = z.object({
  token: z.string().trim().max(600),
})

export const StoreBookOrderQuery = z.object({
  session_id: z.string().trim().regex(CHECKOUT_SESSION_ID),
})

export type StoreBookRequestBody = z.infer<typeof StoreBookRequestSchema>
export type StoreBookCheckoutBody = z.infer<typeof StoreBookCheckoutSchema>
export type StoreBookOfferQueryType = z.infer<typeof StoreBookOfferQuery>
export type StoreBookOrderQueryType = z.infer<typeof StoreBookOrderQuery>
