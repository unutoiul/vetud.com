// Makes the pictures for the email campaigns in campaigns/: JPEGs (Outlook doesn't show WebP), sized
// for a 600 px email at 2x. They're served by the site from public/brand/email/campaign/, so they must
// be deployed before a campaign is sent.
// Usage: npm run emails:campaign-images
import { mkdirSync, statSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import sharp from "sharp"

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..")
const IMAGES = path.join(ROOT, "public", "images")
const OUT = path.join(ROOT, "public", "brand", "email", "campaign")
mkdirSync(OUT, { recursive: true })

const jpeg = { quality: 80, mozjpeg: true, chromaSubsampling: "4:4:4" }

// The two closed boxes, trimmed to the box and padded on white, 560 wide.
for (const name of ["tirzepatide", "retatrutide"]) {
  const trimmed = await sharp(path.join(IMAGES, `${name}-closed.webp`))
    .trim({ background: "#ffffff", threshold: 12 })
    .toBuffer()
  await sharp(trimmed)
    .resize(520, 270, { fit: "contain", background: "#ffffff" })
    .extend({ top: 20, bottom: 20, left: 20, right: 20, background: "#ffffff" })
    .flatten({ background: "#ffffff" })
    .jpeg(jpeg)
    .toFile(path.join(OUT, `${name}-box.jpg`))
}

// The hero, as on the page: two VETUD pens over the alpine artwork. 1200×640, shown at 600×320.
// No words in the picture: the offer is written in the email, so it still reads with images off.
{
  const width = 1200
  const height = 640
  const alpine = await sharp(path.join(IMAGES, "alpine.webp"))
    .extract({ left: 0, top: 205, width: 1536, height: 819 })
    .resize(width, height)
    .toBuffer()
  const pen = (size) => sharp(path.join(IMAGES, "vetud-pen.webp")).resize(size).toBuffer()
  // Side by side and slightly apart, the back one higher, as in the page's hero.
  const back = await pen(520)
  const front = await pen(520)
  await sharp(alpine)
    .composite([
      { input: back, left: 440, top: 14 },
      { input: front, left: 600, top: 166 },
    ])
    .flatten({ background: "#ffffff" })
    .jpeg(jpeg)
    .toFile(path.join(OUT, "pens-hero.jpg"))
}

for (const file of ["pens-hero.jpg", "tirzepatide-box.jpg", "retatrutide-box.jpg"]) {
  const meta = await sharp(path.join(OUT, file)).metadata()
  console.log(`${file}  ${meta.width}×${meta.height}  ${Math.round(statSync(path.join(OUT, file)).size / 1024)} KB`)
}
