import data from "./customer-reviews.json"

/**
 * The homepage's proof line and customer reviews (owner, 2026-12-16), kept in customer-reviews.json.
 *
 * `rating` and `ordersShipped` make the line under the homepage carousel and above the reviews
 * (five stars, over 20,000 orders shipped). Both must match the shop's own records.
 *
 * `reviews` are shown on the homepage word for word, in the language the customer wrote them, and
 * are never machine-translated. Add only real reviews from real customers who agreed to have them
 * shown (WhatsApp, email, a review site), and keep the original message as proof. Invented,
 * rewritten or cherry-picked reviews, and ratings or counts that can't be backed up, are unlawful
 * in the EU (Unfair Commercial Practices Directive, Annex I 23b–23c) and the US (FTC 16 CFR 465).
 * The reviews section stays hidden while the list is empty.
 *
 * Each review has these fields:
 * - name: first name and last initial, as the customer agreed to
 * - date: YYYY-MM-DD, when they sent it
 * - rating: 1 to 5
 * - text: their words
 * - title (optional): a heading they gave it
 * - country (optional): two-letter country code, e.g. de
 * - product (optional): the product handle, e.g. bpc-157, to link the product they bought
 * - lang (optional): the language the text is in, e.g. de (English when left out)
 * - verifiedOrder (optional): true only when you matched the review to one of their orders
 */
export type CustomerReview = {
  name: string
  date: string
  rating: number
  text: string
  title?: string
  country?: string
  product?: string
  lang?: string
  verifiedOrder?: boolean
}

const valid = (review: Partial<CustomerReview>): review is CustomerReview =>
  typeof review.name === "string" &&
  review.name.trim() !== "" &&
  typeof review.text === "string" &&
  review.text.trim() !== "" &&
  typeof review.date === "string" &&
  !Number.isNaN(Date.parse(review.date)) &&
  Number.isInteger(review.rating) &&
  Number(review.rating) >= 1 &&
  Number(review.rating) <= 5

/** Shop-wide proof: the average rating and how many orders have shipped. */
export const STORE_PROOF = {
  rating: Number(data.rating) || 0,
  ordersShipped: Number(data.ordersShipped) || 0,
}

/** Every well-formed review, newest first. */
export const CUSTOMER_REVIEWS: CustomerReview[] = (data.reviews as Partial<CustomerReview>[])
  .filter(valid)
  .sort((a, b) => b.date.localeCompare(a.date))
