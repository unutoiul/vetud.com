// Puts a vetud.com email campaign into Resend as a Broadcast draft: creates it the first time (and
// records its ID in campaigns.json), updates it afterwards. It never sends. Review the draft in Resend
// (Broadcasts), send yourself a test, then send or schedule it there.
// The pictures must be live first: run `node campaigns/images.mjs`, commit, deploy the site.
// Drafts live in the VETUD Resend account (not the backend's): needs RESEND_API_KEY_VETUD, in the
// environment or in .env.resend at the repo root. The IDs in campaigns.json belong to that account.
// Usage: node campaigns/broadcast.mjs <campaign-name>        e.g. book-launch-2026
import { readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const MANIFEST = path.join(HERE, "campaigns.json")
const SITE_URL = "https://www.vetud.com"
/** Gmail clips messages above 102 KB. */
const MAX_BYTES = 100 * 1024

/** The VETUD account's key, from the environment or from .env.resend at the repo root. */
function apiKey() {
  if (process.env.RESEND_API_KEY_VETUD) return process.env.RESEND_API_KEY_VETUD
  try {
    return /^RESEND_API_KEY_VETUD=(.*)$/m
      .exec(readFileSync(path.join(HERE, "..", "..", "..", ".env.resend"), "utf8"))?.[1]
      ?.trim()
      .replace(/^["']|["']$/g, "")
  } catch {
    return undefined
  }
}

const name = process.argv[2]
const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"))
const campaign = manifest[name]
if (!campaign) throw new Error(`Name a campaign from campaigns.json: ${Object.keys(manifest).join(", ")}`)
// Resend won't save a draft without a segment to send to.
if (!campaign.segmentId) throw new Error(`${name}: set segmentId in campaigns.json to a segment in the VETUD Resend account`)

const html = readFileSync(path.join(HERE, `${name}.html`), "utf8")
const text = readFileSync(path.join(HERE, `${name}.txt`), "utf8")
const problems = []
if (Buffer.byteLength(html) > MAX_BYTES)
  problems.push(`HTML is ${Buffer.byteLength(html)} bytes, over Gmail's clipping limit`)
for (const body of [html, text])
  if (!body.includes("{{{RESEND_UNSUBSCRIBE_URL}}}")) problems.push("an unsubscribe link is missing")
// vetud.com never links to or mentions the shop (owner, 2026-11-12).
if (/vetudpeptides\.com|pep\.company/i.test(html + text)) problems.push("mentions the shop")
for (const [, src] of html.matchAll(/<img[^>]+src="([^"]+)"/g))
  if (!src.startsWith(`${SITE_URL}/`)) problems.push(`image outside ${SITE_URL}: ${src}`)
if (problems.length) throw new Error(`${name}: ${problems.join("; ")}`)

// Every picture must be served before the campaign goes out.
const missing = []
for (const url of new Set([...html.matchAll(/<img[^>]+src="([^"]+)"/g)].map((match) => match[1]))) {
  const res = await fetch(url, { method: "HEAD" }).catch(() => null)
  const ok = res?.ok && res.headers.get("content-type")?.startsWith("image/")
  console.log(`${ok ? "live   " : "MISSING"}  ${url}`)
  if (!ok) missing.push(url)
}
if (missing.length) console.warn(`${missing.length} picture(s) aren't live yet: deploy vetud.com before sending.`)

const key = apiKey()
if (!key) throw new Error("Set RESEND_API_KEY_VETUD, or add it to .env.resend at the repo root")
const resend = async (method, url, body) => {
  const res = await fetch(`https://api.resend.com${url}`, {
    method,
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(`${method} ${url}: ${res.status} ${JSON.stringify(json)}`)
  return json
}

const content = {
  name: campaign.name,
  segment_id: campaign.segmentId,
  from: campaign.from,
  reply_to: campaign.replyTo,
  subject: campaign.subject,
  preview_text: campaign.previewText,
  html,
  text,
}
if (campaign.id) {
  await resend("PATCH", `/broadcasts/${campaign.id}`, content)
} else {
  const created = await resend("POST", "/broadcasts", content)
  campaign.id = created.id
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n")
}
const live = await resend("GET", `/broadcasts/${campaign.id}`)
console.log(
  `${live.status}  ${campaign.name}  ${campaign.id}  (${live.html === html ? "content matches" : "CONTENT DIFFERS"})`,
)
console.log(`Review it at https://resend.com/broadcasts/${campaign.id}`)
