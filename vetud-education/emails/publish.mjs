// Publishes the built templates to Resend: creates a template the first time (and records its ID),
// updates it afterwards, publishes it and reads it back to verify. Then rewrites the backend's
// template-ids.ts from templates.json, so the backend sends exactly these templates.
// Needs RESEND_API_KEY (environment, or vetud-education/backend/.env), and the logo live on vetud.com.
// Usage: node publish.mjs [template-name ...]     (no names: all templates)
import { readFileSync, writeFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { LOGO_URL, VARIABLE_FALLBACKS, buildAll, manifest } from "./build.mjs"

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const MANIFEST = path.join(ROOT, "templates.json")
const TEMPLATE_IDS = path.join(ROOT, "..", "backend", "src", "modules", "resend", "template-ids.ts")

/** A setting from the environment, or else from vetud-education/backend/.env. */
function setting(name) {
  if (process.env[name]) return process.env[name]
  try {
    const env = readFileSync(path.join(ROOT, "..", "backend", ".env"), "utf8")
    return new RegExp(`^${name}=(.*)$`, "m")
      .exec(env)?.[1]
      ?.trim()
      .replace(/^["']|["']$/g, "")
  } catch {
    return undefined
  }
}
const key = setting("RESEND_API_KEY")
if (!key) throw new Error("Set RESEND_API_KEY, or add it to vetud-education/backend/.env")

const logo = await fetch(LOGO_URL)
if (!logo.ok || !logo.headers.get("content-type")?.startsWith("image/png")) {
  throw new Error(
    `The logo isn't live at ${LOGO_URL} (${logo.status}). It is in vetud-education/frontend/public/brand/email; deploy the education site first.`,
  )
}

/**
 * book-purchase's button is DOWNLOAD_URL, which the backend fills with the buyer's own link. Resend's
 * "Send test" can't, so its fallback is the backend's key link (owner, 2026-12-16: the test button must
 * download the PDF). The key is secret (the repo is public): it comes from BOOK_FALLBACK_KEY in the
 * environment or backend/.env, the same value as on Railway.
 */
const BOOK_BACKEND_URL = "https://medusa-server-production-9568.up.railway.app"
const bookFallbackKey = setting("BOOK_FALLBACK_KEY")
const fallbacks = {
  ...VARIABLE_FALLBACKS,
  ...(bookFallbackKey
    ? { DOWNLOAD_URL: `${BOOK_BACKEND_URL}/book/download?key=${encodeURIComponent(bookFallbackKey)}` }
    : {}),
}

const only = process.argv.slice(2)
const emails = buildAll().filter((email) => !only.length || only.includes(email.name))
if (only.length && emails.length !== only.length) throw new Error(`Unknown template in: ${only.join(", ")}`)
if (emails.some((email) => email.variables.includes("DOWNLOAD_URL")) && !bookFallbackKey)
  throw new Error("Set BOOK_FALLBACK_KEY (backend/.env or the environment), or book-purchase test sends get a dead button")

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

for (const email of emails) {
  const meta = manifest[email.name]
  // Variables are sent every time, so a variable added to a template is declared in Resend too.
  const variables = email.variables.map((variable) => ({
    key: variable,
    type: "string",
    fallback_value: fallbacks[variable] ?? "",
  }))
  const content = { name: meta.name, subject: email.subject, html: email.html, text: email.text, variables }
  if (!meta.id) {
    const created = await resend("POST", "/templates", { alias: meta.alias, ...content })
    meta.id = created.id
    writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n")
  } else {
    await resend("PATCH", `/templates/${meta.id}`, content)
  }
  await resend("POST", `/templates/${meta.id}/publish`)
  const live = await resend("GET", `/templates/${meta.id}`)
  const declared = new Set((live.variables ?? []).map((variable) => variable.key))
  const missing = email.variables.filter((variable) => !declared.has(variable))
  const ok = live.status === "published" && live.html === email.html && live.text === email.text && !missing.length
  console.log(
    `${ok ? "published" : "MISMATCH "}  ${email.name}  ${meta.id}${missing.length ? `  missing: ${missing}` : ""}`,
  )
  if (!ok) process.exitCode = 1
}

const ids = Object.entries(manifest)
  .filter(([, meta]) => meta.id)
  .map(([name, meta]) => `  "${name}": "${meta.id}",`)
writeFileSync(
  TEMPLATE_IDS,
  `import type { EmailTemplate } from "./templates"

/**
 * IDs of the published VETUD education templates in Resend. Written by vetud-education/emails/publish.mjs from
 * templates.json: change the emails there, not here.
 */
export const RESEND_TEMPLATE_IDS: Partial<Record<EmailTemplate, string>> = {
${ids.join("\n")}
}
`,
)
