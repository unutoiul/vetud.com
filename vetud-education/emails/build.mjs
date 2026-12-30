// Builds the education site's Resend email templates: one shared layout (logo header, and for readers an
// unsubscribe line at the bottom) around each template's body in templates/. Output goes to dist/.
// No education notice or "VETUD · vetud.com" line in the footer (owner, 2026-12-16: "not needed").
// The layout matches the shop's emails (vetud-shop/emails), with vetud.com links and never a link to
// the shop. The one exception is shop-picks ("page": true), the shop's own advert: a whole HTML page, used
// as it is, that only goes to people who agreed to it on the book form (owner request 2026-12-30). The logo is the VETUD Science Lab PNG served by vetud.com, so the owner can tell these emails
// from the shop's, which carry the Peptide Series logo (owner, 2026-11-29).
// Usage: node build.mjs        (checks and writes dist/<name>.html and dist/<name>.txt)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = path.dirname(fileURLToPath(import.meta.url))
export const SITE_URL = "https://www.vetud.com"
/** ?v=2: the new cover (2026-12-15) replaced the file in place; a new address keeps mail apps' image caches from showing the old one. */
const BOOK_COVER_URL = `${SITE_URL}/images/book/peptides-the-complete-guide-email.jpg?v=2`
const BOOK_TITLE = "Peptides: The Complete Guide"
/**
 * The book at the top of the readers' book emails: the book alone on pure white, no shadows (owner,
 * 2026-12-16, after a navy version, a decorated one and two with shadows: "remove the shadows, make the
 * book look clean"). Made from the site's book cutout; 1200x680, shown at 598x339, so it melts into the
 * white card. The navy version (peptides-complete-guide-hero.jpg) stays online for the emails already
 * sent with it.
 */
const BOOK_HERO_URL = `${SITE_URL}/brand/email/book/peptides-complete-guide-hero-clean.jpg`
export const LOGO_URL = `${SITE_URL}/brand/email/vetud-science-lab-logo.png`
const FONT = "Manrope,'Helvetica Neue',Arial,Helvetica,sans-serif"
const UNSUBSCRIBE = {
  en: { html: "Don&#39;t want these emails?", text: "Don't want these emails? Unsubscribe:", link: "Unsubscribe" },
  fr: {
    html: "Vous ne voulez plus de ces e-mails ?",
    text: "Vous ne voulez plus de ces e-mails ? Se désinscrire :",
    link: "Se désinscrire",
  },
}
/**
 * Every reader's email ends with an unsubscribe link (owner request 2026-11-28); the backend fills in
 * UNSUBSCRIBE_URL with a signed link for the recipient. Until it does (or for an email sent some other
 * way), the link opens an email to us instead. Emails to the owner (audience "owner") have no link.
 */
export const VARIABLE_FALLBACKS = { UNSUBSCRIBE_URL: "mailto:contact@vetud.com?subject=Unsubscribe" }
/** Gmail clips messages above 102 KB. */
const MAX_BYTES = 100 * 1024

export const manifest = JSON.parse(readFileSync(path.join(ROOT, "templates.json"), "utf8"))

/** Pictures in the shop's advert are the shop's own, already online for its campaigns. */
const SHOP_PICTURES = "https://www.vetudpeptides.com/brand/email/"

const forReaders = (meta) => meta.audience !== "owner"

/** The variables a template declares in Resend: its own, plus UNSUBSCRIBE_URL for readers' emails. */
export const variablesOf = (meta) => [...meta.variables, ...(forReaders(meta) ? ["UNSUBSCRIBE_URL"] : [])]

/** The readers' footer: only the unsubscribe line, under a thin rule. The owner's emails have none. */
function unsubscribeHtml(lang) {
  const words = UNSUBSCRIBE[lang]
  return `
  <tr><td style="padding:0 32px 28px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid #e2e8f0;padding-top:20px;">
      <p style="margin:0;font-family:${FONT};font-size:13px;line-height:20px;color:#67758b;">${words.html} <a href="{{{UNSUBSCRIBE_URL}}}" style="font-family:${FONT};color:#3268aa;text-decoration:underline;">${words.link}</a></p>
    </td></tr></table>
  </td></tr>`
}

function bookSummary(link) {
  return `<tr><td bgcolor="#edf3f6" style="padding:16px 24px;background-color:#edf3f6;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
      <td width="72" valign="middle"><a href="${link.href}"><img src="${BOOK_COVER_URL}" width="72" height="96" alt="${link.label}" style="display:block;border:0;border-radius:3px;color:#15265e;font:13px Arial,sans-serif;"></a></td>
      <td valign="middle" style="padding-left:16px;">
        <p style="margin:0 0 4px;font-family:${FONT};color:#386d86;font-size:13px;line-height:18px;">PDF edition</p>
        <p style="margin:0;font-family:Georgia,'Times New Roman',serif;color:#15265e;font-size:23px;line-height:28px;">${BOOK_TITLE}</p>
      </td>
    </tr></table>
  </td></tr>`
}

/** The readers' book emails open with the book itself, large, at the very top (no logo row). */
function bookHero(link) {
  return `<tr><td bgcolor="#ffffff" align="center" style="padding:16px 0 0;background-color:#ffffff;">
    <a href="${link.href}" style="text-decoration:none;"><img src="${BOOK_HERO_URL}" width="598" height="339" alt="${link.label}" style="display:block;width:100%;max-width:598px;height:auto;border:0;outline:none;text-decoration:none;color:#15265e;font-family:${FONT};font-size:15px;line-height:22px;"></a>
  </td></tr>
  <tr><td bgcolor="#ffffff" align="center" style="padding:6px 32px 28px;background-color:#ffffff;border-bottom:1px solid #e8edf4;">
    <p style="margin:0 0 8px;font-family:${FONT};font-size:12px;line-height:16px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#1f7a90;">PDF edition</p>
    <p style="margin:0;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:34px;color:#15265e;">${BOOK_TITLE}</p>
    <p style="margin:8px 0 0;font-family:${FONT};font-size:15px;line-height:22px;color:#506174;">The peptides people ask about most, in plain language.</p>
  </td></tr>`
}

/** The VETUD Science Lab logo across the top of every email except the readers' book emails. */
function logoRow() {
  return `  <tr><td style="padding:24px 32px 20px;border-bottom:3px solid #15265e;">
    <a href="${SITE_URL}" style="text-decoration:none;"><img src="${LOGO_URL}" width="220" height="46" alt="VETUD Science Lab" style="display:block;width:220px;max-width:100%;height:auto;border:0;outline:none;text-decoration:none;font-family:${FONT};font-size:20px;line-height:28px;font-weight:700;color:#15265e;"></a>
  </td></tr>`
}

function layout({ lang, preheader, rows, unsubscribe, bookLink, audience }) {
  // The owner's alerts keep the logo and the small cover strip. Readers' book emails open straight on the
  // book, large, with no logo above it (owner, 2026-12-16: "remove the logo from the email header, not needed").
  const hero = bookLink && audience !== "owner"
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${bookLink ? BOOK_TITLE + " · VETUD" : "VETUD"}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f7fc;">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:#f3f7fc;">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f3f7fc" style="background-color:#f3f7fc;">
<tr><td align="center" style="padding:24px 12px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="max-width:600px;background-color:#ffffff;border:1px solid #e2e8f0;">
${hero ? "" : logoRow()}
${bookLink ? (hero ? bookHero(bookLink) : bookSummary(bookLink)) + "\n" : ""}${rows.trim()}${unsubscribe ? unsubscribeHtml(lang) : ""}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>
`
}

function plainText(body, lang, unsubscribe) {
  const footer = unsubscribe ? `\n\n${"-".repeat(40)}\n\n${UNSUBSCRIBE[lang].text} {{{UNSUBSCRIBE_URL}}}` : ""
  return `${body.trim()}${footer}\n`
}

/** Every template, built and checked: { name, id, subject, html, text }. */
export function buildAll() {
  return Object.entries(manifest).map(([name, meta]) => {
    const lang = meta.lang ?? "en"
    const rows = readFileSync(path.join(ROOT, "templates", `${name}.html`), "utf8")
    const unsubscribe = forReaders(meta)
    const words = readFileSync(path.join(ROOT, "templates", `${name}.txt`), "utf8")
    const html = meta.page
      ? rows
      : layout({
          lang,
          preheader: meta.preheader,
          rows,
          unsubscribe,
          bookLink: meta.bookLink,
          audience: meta.audience,
        })
    const text = meta.page ? words : plainText(words, lang, unsubscribe)
    const variables = variablesOf(meta)
    const problems = []
    const used = new Set(
      [...`${html}${text}${meta.subject}`.matchAll(/\{\{\{\s*([A-Z0-9_]+)\s*\}\}\}/g)].map((m) => m[1]),
    )
    for (const variable of used)
      if (!variables.includes(variable)) problems.push(`uses {{{${variable}}}}, which the template doesn't declare`)
    for (const variable of variables) if (!used.has(variable)) problems.push(`declares ${variable} but never uses it`)
    if (meta.name.length > 50) problems.push("Resend template names are 50 characters at most")
    // The education site never links to the shop or loads anything from it.
    for (const [, href] of html.matchAll(/href="([^"]+)"/g))
      if (/pep\.company/i.test(href)) problems.push(`links to the shop: ${href}`)
    if (/pep\.company/i.test(text)) problems.push("the text version mentions the shop")
    if (/pep.company/i.test(html.replace(/href="[^"]*"/g, ""))) problems.push("loads something from the shop")
    for (const [, src] of html.matchAll(/<img[^>]+src="([^"]+)"/g))
      if (meta.page ? !src.startsWith(SHOP_PICTURES) : src !== LOGO_URL && !(meta.bookLink && (src === BOOK_COVER_URL || src === BOOK_HERO_URL)))
        problems.push(`Unexpected template image: ${src}`)
    if (Buffer.byteLength(html) > MAX_BYTES)
      problems.push(`HTML is ${Buffer.byteLength(html)} bytes, over Gmail's clipping limit`)
    if (problems.length) throw new Error(`${name}: ${problems.join("; ")}`)
    return { name, id: meta.id, subject: meta.subject, html, text, variables }
  })
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(path.join(ROOT, "dist"), { recursive: true })
  for (const email of buildAll()) {
    writeFileSync(path.join(ROOT, "dist", `${email.name}.html`), email.html)
    writeFileSync(path.join(ROOT, "dist", `${email.name}.txt`), email.text)
    console.log(`${email.name.padEnd(24)} ${(Buffer.byteLength(email.html) / 1024).toFixed(1)} KB`)
  }
}
