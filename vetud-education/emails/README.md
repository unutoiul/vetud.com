# Education email templates

Every vetud.com email is a published template in Resend: password reset, welcome, sign-in code, email-list confirmation (English and French), admin invitation, and the two owner emails (contact form, new email-list subscriber). This folder is their source. They have their own templates, separate from the shop's, so a change to the shop's emails never reaches vetud.com.

The layout in `build.mjs` matches the shop's emails (`vetud-shop/emails`): the VETUD Science Lab logo (`frontend/public/brand/email/vetud-science-lab-logo.png`, served from vetud.com; the shop's emails carry the Peptide Series logo, so the owner can tell them apart), a white 600px card with a navy rule, Manrope, sentence-case navy buttons, and the education notice at the bottom. Links go to vetud.com only; `build.mjs` refuses any link to the shop's old address.

`shop-picks` is the exception: the shop's own advert (its best-known peptides, no prices or offers, so it never goes out of date), adapted from the shop's best-sellers campaign. It is a whole HTML page (`"page": true`), sent once by `backend/src/lib/shop-picks.ts`, straight after the book's own email, to someone who ticks "email me about the peptides at vetudpeptides.com" on a book form (`backend/src/jobs/send-shop-picks.ts` retries a send that failed). If you add an offer to it, take the offer out again when it ends.

`templates/<name>.html` holds each email's body rows and `templates/<name>.txt` its plain-text version. `templates.json` has each template's Resend ID, name, subject, preview text, variables and language. The backend only fills in the variables (`backend/src/modules/resend/templates.ts`) and sends the template by its ID (`template-ids.ts`).

```bash
node build.mjs     # checks every template and writes dist/
node publish.mjs   # creates or updates, publishes and reads back each template, then rewrites template-ids.ts
node publish.mjs sign-in-code   # only the templates named
```

`publish.mjs` needs `RESEND_API_KEY` in the environment or in `backend/.env`. Template names are limited to 50 characters, and Resend reserves some variable names, such as `EMAIL`. An edited template goes live as soon as it's published; a new template or variable also needs a backend deploy.

The four book templates use the storefront’s email-sized JPEG. Deploy the storefront assets first. From the backend directory, `npx medusa exec ./src/scripts/update-book-listing.ts` updates the existing Stripe product with its cover and title. From this directory, `node publish.mjs book-offer book-checkout-started book-purchase book-owner-alert` publishes the book emails.

`book-purchase` (sent after payment) links straight to the PDF on Google Drive; the link is written in its HTML, its text and its `bookLink` in `templates.json`. To swap the file, change those three and publish. The Drive file must be shared as "Anyone with the link" with downloads allowed, or buyers see a Google sign-in page.

The templates live in the Resend account the backends send through: since 2026-12-22 that is the VETUD account, whose key is `RESEND_API_KEY_VETUD` in `.env.resend` at the repo root (the local `backend/.env` key is out of date).

Readers' emails end with an unsubscribe link (owner, 2026-11-28; in French for the French confirmation). The backend fills `UNSUBSCRIBE_URL` with a signed link to `/<lang>/newsletter/unsubscribe`; when it's missing, Resend uses the fallback, an email to contact@vetud.com. Templates marked `"audience": "owner"` in `templates.json` (owner alerts, contact form, admin invitation) have no link.

Confirmed email-list subscribers are also Resend contacts (`backend/src/lib/resend-contacts.ts`), in the segment "VETUD Learn email list (vetud.com)", with `source` = "vetud.com email list" and `language`. They're added when they confirm, taken out when they unsubscribe, and `backend/src/jobs/sync-email-list-to-resend.ts` catches up every hour (everything on its first run after a deploy). The shop's subscribers are in a different segment.

## Campaigns (marketing emails)

`campaigns/` holds one-off marketing emails sent as Resend Broadcasts to the "VETUD Learn email list (vetud.com)" segment. They are whole HTML pages (not built with the layout above), with Resend's own `{{{RESEND_UNSUBSCRIBE_URL}}}` link, and never mention the shop (their readers signed up for guides, not for the shop).

```bash
node campaigns/images.mjs                        # pictures → frontend/public/brand/email/campaign/
node campaigns/broadcast.mjs book-launch-2026    # creates or updates the Broadcast draft; never sends
```

Broadcasts live in the VETUD Resend account (vetud.com, vetudpeptides.com and beslimnow.com verified), not the one the backend sends through: `broadcast.mjs` reads `RESEND_API_KEY_VETUD` from the environment or from `.env.resend` at the repo root (gitignored), and the IDs in `campaigns.json` belong to that account.

Deploy vetud.com before sending so the pictures load. Review the draft in Resend (Broadcasts), send yourself a test, then send or schedule it there.
