# Shop email templates

Every shop email is a published template in Resend (Dashboard → Templates), customer emails and owner alerts alike. This folder is their source. They share one layout in `build.mjs`:

- the VETUD Peptide Series logo (`frontend/public/brand/email/vetud-peptide-series-logo.png`, served at `https://www.vetudpeptides.com/brand/email/…`, a 660×139 PNG of about 5 KB), linking to the shop. vetud.com's emails carry the Science Lab logo instead, so the owner can tell them apart
- a white 600px card on pale blue `#f3f7fc`, with a navy `#15265e` rule under the logo
- Manrope with web-safe fallbacks, sentence-case navy buttons with 4px corners
- the research-use notice and a vetudpeptides.com link at the bottom

`templates/<name>.html` holds each email's body rows and `templates/<name>.txt` its plain-text version. `templates.json` has each template's Resend ID, name, subject, preview text and variables. The backend only fills in the variables (`backend/src/modules/resend/templates.ts`) and sends the template by its ID (`template-ids.ts`).

```bash
node build.mjs     # checks every template and writes dist/
node publish.mjs   # creates or updates, publishes and reads back each template, then rewrites template-ids.ts
node publish.mjs password-reset   # only the templates named
```

To add an email: write `templates/<name>.html` and `.txt`, add an entry to `templates.json` with `"id": null`, a `name` of 50 characters at most and its `variables`, and run `publish.mjs`. It creates the template and records its ID. Resend reserves some variable names, such as `EMAIL`.

`build.mjs` refuses a variable the template doesn't declare, any link to vetud.com, images from outside vetudpeptides.com, and HTML over Gmail's 102 KB clipping limit. `publish.mjs` needs `RESEND_API_KEY` (in the environment or `backend/.env`) and refuses to run until the logo is live on the storefront. An edited template goes live as soon as it's published. A new template, or a new variable, also needs a backend deploy.

The education site has its own templates, built from `vetud-education/emails/`.

Customer emails end with "Don't want these emails? Unsubscribe" (owner, 2026-11-28). The backend fills `UNSUBSCRIBE_URL` with a signed link to the storefront's unsubscribe page; when it's missing, Resend uses the fallback, an email to contact@vetud.com. Templates marked `"audience": "owner"` in `templates.json` go to the owner or the admin team and have no link.

Newsletter subscribers are also Resend contacts (`backend/src/lib/resend-contacts.ts`), in the segment "VETUD Shop + BeSlimNow subscribers", with a `source` property ("VETUD shop pop-up" or "BeSlimNow pen page") and `country`. Sign-ups are added at once, unsubscribes are taken out, and `backend/src/jobs/sync-newsletter-to-resend.ts` catches up every hour (everything on its first run after a deploy).

## Campaigns (marketing emails)

`campaigns/` holds one-off marketing emails sent as Resend Broadcasts to the "VETUD Shop + BeSlimNow subscribers" segment. They are whole HTML pages (not built with the layout above), with Resend's own `{{{RESEND_UNSUBSCRIBE_URL}}}` link.

```bash
node campaigns/images.mjs                                  # pictures → frontend/public/brand/email/campaign/
node campaigns/broadcast.mjs christmas-best-sellers-2026   # creates or updates the Broadcast draft; never sends
```

Broadcasts live in the VETUD Resend account (vetud.com, vetudpeptides.com and beslimnow.com verified), not the one the backend sends through: `broadcast.mjs` reads `RESEND_API_KEY_VETUD` from the environment or from `.env.resend` at the repo root (gitignored), and the IDs in `campaigns.json` belong to that account.

Deploy the storefront before sending so the pictures load. Review the draft in Resend (Broadcasts), send yourself a test, then send or schedule it there. Prices in a campaign are written by hand: check them against the live store first.
