# Marketing: VETUD Peptides email campaigns

Sales email campaigns for the shop (www.vetudpeptides.com), in the same style as the shop's earlier campaigns in `vetud-shop/emails/campaigns`: white page, navy bar, the Peptide Series logo, a dark offer panel, product cards with the old and new price, the shipping panel, WhatsApp and an unsubscribe link.

The Christmas set sells peptides, led by weight management (Semaglutide, Tirzepatide and Retatrutide). Send them in this order:

| Campaign | Subject | Send |
| --- | --- | --- |
| `weight-management-2026` | Semaglutide, Tirzepatide and Retatrutide, 30% off | First, as soon as the pictures are live |
| `christmas-last-chance-2026` | Last days: 30% off ends 25 December | 22 or 23 December |

## Partner email: code KRISTIAN

`partner-kristian` is the partner email **to Kristian** (not to customers or the subscriber list): the code **KRISTIAN** gives Kristian's audience 5% off at vetudpeptides.com and beslimnow.com, on top of any sale, with no end date (a Medusa promotion, Admin > Promotions), and Kristian earns **15% commission** on every sale made with the code, on both sites. It has no prices in it, so it doesn't go out of date when a sale ends. It's saved in the VETUD Resend account as the **template** "Partner · KRISTIAN code (15% commission)" (`templateId` in `campaigns.json`), not as a broadcast: it goes to one person, and a broadcast needs a segment (the plan's 3 are taken). It has no unsubscribe link for that reason. Orders with the code show it: the shop's Medusa order promotions and BeSlimNow's `promo_code`.

## Partner email: Vitals Thailand

`partner-vitals-thailand` is a one-to-one wholesale offer to Vitals Thailand (vitals.co.th): 65% off VETUD's US list prices on orders of $3,000 or more, **pen kit boxes only** (owner: no vials): Semaglutide, Tirzepatide, Retatrutide at 10/20/40 mg, then Tesamorelin, AOD-9604, 5-Amino-1MQ, MOTS-c from-prices. It says VETUD is based in Bangkok and offers to meet in person ("Book a meeting" opens an email to contact@vetud.com). Prices are the live US list prices of 23 December 2026 × 0.35; recheck them if list prices change. Thailand isn't a shop country, so orders go by email or WhatsApp → partner invoice → bank transfer; there is no discount code. Saved as a draft template in both Resend accounts (`templateId`, `templateIdOldAccount` in `campaigns.json`).

Each campaign has an `.html` file (the email) and a `.txt` file (the plain-text part). Subjects, preview text, sender and audience are in `campaigns.json`.

## Before sending

1. **Check the prices.** The prices in the emails are the live US prices on 16 December 2026: the regular price struck through, the Christmas price (30% off, ends 25 December) in bold. If a price or the sale changes, fix the email first. After 25 December these emails are out of date.
2. **Put the pictures online.** New pictures are made by `node marketing/images.mjs` (run from the repo root) into `vetud-shop/frontend/public/brand/email/campaign/`. They only show in the email once the storefront is committed and deployed.
3. **Make the draft.** `node marketing/broadcast.mjs weight-management-2026` creates or updates a draft in the VETUD Resend account, using `RESEND_API_KEY_VETUD` from `.env.resend` at the repo root. It never sends. It refuses an email over 100 KB, without an unsubscribe link, with a link to vetud.com, or with pictures hosted elsewhere, and it tells you which pictures aren't live yet.
4. **Review and send in Resend** (Broadcasts): send yourself a test, then send or schedule it.

## Rules for these emails

- The audience is the shop's subscribers ("VETUD Shop + BeSlimNow subscribers"). Never the "Holland" segment, never the unrelated contacts in the account.
- Research use only. No doses, no human-use or health claims, no before/after pictures. Describe what a product is and what it is studied in, as the shop does.
- Shop emails never link to vetud.com (the education site). contact@vetud.com as a mail address is fine.
- Peptides only: no BAC water or other supplies in these emails.
- Keep the layout the same everywhere: product cards come in pairs with the same picture framing (made by images.mjs exactly like the shop's earlier cards), and every card has a pill, the name, a one-line description, the sizes, the old and new price, and "View product".
- Product links have no country in them (`/products/retatrutide`): the shop sends each reader to their own country and currency.
