import type { EmailTemplate } from "./templates"

/**
 * IDs of the published VETUD education templates in Resend. Written by vetud-education/emails/publish.mjs from
 * templates.json: change the emails there, not here.
 */
export const RESEND_TEMPLATE_IDS: Partial<Record<EmailTemplate, string>> = {
  "email-list-signup-admin": "be5cfe22-5df8-4290-b3e6-dca074029ef8",
  "contact-message": "fa7c1c08-0cce-4d61-886b-1b1d3dfa0b82",
  "password-reset": "27ba434d-4f74-42a4-a630-cacedc167a27",
  "customer-welcome": "77256b0b-ffd9-4196-9f23-fc945f334376",
  "user-invite": "4fc745da-a714-4d20-a880-810b161d5912",
  "sign-in-code": "7430bc3f-8059-4543-8a91-552cf7b69286",
  "email-list-confirm": "010a7d2a-a333-4805-886e-284f67c554c7",
  "email-list-confirm-fr": "d2466d59-62d4-4c1b-97f3-dd78e30bfed8",
  "email-change-code": "c136b3d9-b37c-41e3-a488-c17819ce7d49",
  "book-purchase": "b4e97b7a-4b7b-4f39-9b55-b47506d1db96",
  "book-offer": "fe46784b-b694-41b3-a516-fd27ddc40d15",
  "book-checkout-started": "dcb5a962-0e53-42ab-8200-b82cd7ccc3fb",
  "book-owner-alert": "16f2cecc-0a87-4bbc-9d13-75758789a8de",
  "shop-picks": "795aa0f5-d364-43c6-b9d4-ebbfa5ee7a14",
}
