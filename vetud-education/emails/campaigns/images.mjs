// Makes the pictures for vetud.com's email campaigns (campaigns/): JPEGs (Outlook doesn't show WebP),
// sized for a 600 px email at 2x, from the site's own book artwork. They're served by vetud.com from
// frontend/public/brand/email/campaign/, so they must be deployed before a campaign is sent.
// Usage: node campaigns/images.mjs
import { mkdirSync, statSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath } from "node:url"

const FRONTEND = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "frontend")
/** sharp comes with the site's dependencies (npm install in frontend/). */
const sharp = createRequire(path.join(FRONTEND, "package.json"))("sharp")
const BOOK = path.join(FRONTEND, "public", "images", "book")
const OUT = path.join(FRONTEND, "public", "brand", "email", "campaign")
mkdirSync(OUT, { recursive: true })

const jpeg = { quality: 72, mozjpeg: true, chromaSubsampling: "4:4:4" }

// The book on the lab bench, as on the book page. 1200×760, shown at 600×380: a little of the bench
// and ceiling is cropped so the cover fills more of a phone screen.
await sharp(path.join(BOOK, "peptides-guide-in-the-lab-detail.webp"))
  .extract({ left: 0, top: 70, width: 2574, height: 1630 })
  .resize(1200, 760)
  .jpeg(jpeg)
  .toFile(path.join(OUT, "book-in-the-lab.jpg"))

for (const file of ["book-in-the-lab.jpg"]) {
  const meta = await sharp(path.join(OUT, file)).metadata()
  console.log(
    `${file.padEnd(22)} ${meta.width}×${meta.height}  ${Math.round(statSync(path.join(OUT, file)).size / 1024)} KB`,
  )
}
