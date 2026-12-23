// Makes the pictures for the campaigns in this folder: JPEGs (Outlook doesn't show WebP), sized for a
// 640 px email at 2x, from the shop's own product photos. The shop serves them from
// vetud-shop/frontend/public/brand/email/campaign/, so commit and deploy the storefront before sending.
// Pictures the earlier shop campaigns made (best-sellers-hero.jpg, retatrutide.jpg, tirzepatide.jpg,
// semaglutide.jpg) are already live and are reused as they are; the new product cards are made exactly
// like them (vetud-shop/emails/campaigns/images.mjs), so every card in a grid looks the same.
// Usage, from the repo root: node "Vetud Peptides Marketing/images.mjs"
import { mkdirSync, statSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath } from "node:url"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND = path.join(HERE, "..", "vetud-shop", "frontend")
/** sharp comes with the storefront's dependencies (npm install in vetud-shop/frontend). */
const sharp = createRequire(path.join(FRONTEND, "package.json"))("sharp")
const PRODUCTS = path.join(FRONTEND, "public", "images", "products")
const OUT = path.join(FRONTEND, "public", "brand", "email", "campaign")
mkdirSync(OUT, { recursive: true })

const jpeg = { quality: 80, mozjpeg: true, chromaSubsampling: "4:4:4" }
const WHITE = "#ffffff"
const made = []

/** A product photo on white, trimmed to the object and scaled to a width or a height. */
const trimmed = async (file, size) =>
  sharp(
    await sharp(path.join(PRODUCTS, file))
      .flatten({ background: WHITE })
      .trim({ background: WHITE, threshold: 10 })
      .toBuffer(),
  )
    .resize(size)
    .toBuffer({ resolveWithObject: true })

// The hero: the three GLP-1 pen kit boxes, closed, in receptor order (Semaglutide 1, Tirzepatide 2,
// Retatrutide 3): two on top, Retatrutide in front. Only the closed boxes: the open ones show the pen's
// instruction steps and needles. 1200×560 like the shop's other campaign heroes, shown at 640 wide.
{
  const width = 1200
  const height = 560
  const boxes = [
    { file: "semaglutide-closed.webp", width: 480, cx: 330, floor: 250 },
    { file: "tirzepatide-closed.webp", width: 480, cx: 870, floor: 250 },
    { file: "retatrutide-closed.webp", width: 560, cx: 600, floor: 532 },
  ]
  const pictures = await Promise.all(boxes.map((box) => trimmed(box.file, { width: box.width })))
  const placed = boxes.map((box, index) => ({
    ...box,
    picture: pictures[index],
    left: Math.round(box.cx - pictures[index].info.width / 2),
    top: box.floor - pictures[index].info.height,
  }))
  // A pale brand-blue backdrop fading to white, and a soft shadow under each box.
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e7effa"/>` +
    `<stop offset="1" stop-color="#f9fbfe"/></linearGradient>` +
    `<filter id="b"><feGaussianBlur stdDeviation="8"/></filter></defs>` +
    `<rect width="${width}" height="${height}" fill="url(#g)"/>` +
    placed
      .map(
        ({ cx, floor, picture }) =>
          `<ellipse cx="${cx}" cy="${floor - 4}" rx="${picture.info.width * 0.47}" ry="12" fill="#15265e" fill-opacity="0.18" filter="url(#b)"/>`,
      )
      .join("") +
    "</svg>"
  await sharp(Buffer.from(svg))
    .composite(
      // The photos are on white: "multiply" lets the backdrop show through their white background.
      placed.map(({ picture, left, top }) => ({ input: picture.data, left, top, blend: "multiply" })),
    )
    .flatten({ background: WHITE })
    .jpeg(jpeg)
    .toFile(path.join(OUT, "glp1-pen-kits-hero.jpg"))
  made.push("glp1-pen-kits-hero.jpg")
}

// One picture per product card, the same as the shop's earlier campaign cards: the dual-chamber vial
// (340 high) and the vial (270 high) side by side on white, standing on one floor. 520×400, shown at 260×200.
for (const handle of ["aod-9604", "tesamorelin", "mots-c", "5-amino-1mq"]) {
  const width = 520
  const height = 400
  const pen = await trimmed(`${handle}-pen.webp`, { height: 340 })
  const vial = await trimmed(`${handle}-vial.webp`, { height: 270 })
  const gap = 26
  const left = Math.round((width - pen.info.width - gap - vial.info.width) / 2)
  const floor = 370
  await sharp({ create: { width, height, channels: 3, background: WHITE } })
    .composite([
      { input: pen.data, left, top: floor - pen.info.height },
      { input: vial.data, left: left + pen.info.width + gap, top: floor - vial.info.height },
    ])
    .jpeg(jpeg)
    .toFile(path.join(OUT, `${handle}.jpg`))
  made.push(`${handle}.jpg`)
}

for (const file of made) {
  const meta = await sharp(path.join(OUT, file)).metadata()
  console.log(
    `${file.padEnd(24)} ${meta.width}×${meta.height}  ${Math.round(statSync(path.join(OUT, file)).size / 1024)} KB`,
  )
}
