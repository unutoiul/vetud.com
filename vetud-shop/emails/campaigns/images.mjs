// Makes the pictures for the shop's email campaigns (campaigns/): JPEGs (Outlook doesn't show WebP),
// sized for a 600 px email at 2x, from the storefront's own product photos and alpine artwork. They're
// served by the storefront from frontend/public/brand/email/campaign/, so they must be deployed
// before a campaign is sent.
// Usage: node campaigns/images.mjs
import { mkdirSync, statSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath } from "node:url"

const FRONTEND = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "frontend")
/** sharp comes with the storefront's dependencies (npm install in frontend/). */
const sharp = createRequire(path.join(FRONTEND, "package.json"))("sharp")
const IMAGES = path.join(FRONTEND, "public", "images")
const PRODUCTS = path.join(IMAGES, "products")
const OUT = path.join(FRONTEND, "public", "brand", "email", "campaign")
mkdirSync(OUT, { recursive: true })

const jpeg = { quality: 80, mozjpeg: true, chromaSubsampling: "4:4:4" }
const WHITE = "#ffffff"
const made = []

/** A product photo on white, trimmed to the object and scaled to a height. */
const trimmed = async (file, height) =>
  sharp(await sharp(path.join(PRODUCTS, file)).trim({ background: WHITE, threshold: 10 }).toBuffer())
    .resize({ height })
    .toBuffer({ resolveWithObject: true })

/**
 * A product photo with its white background cut away: every near-white pixel that can be reached
 * from the edge of the photo becomes transparent, so the white label and the glass highlights inside
 * the outline stay. The edge is softened by a pixel.
 */
async function cutOut(file, height) {
  const { data, info } = await trimmed(file, height).then(({ data }) =>
    sharp(data).ensureAlpha().raw().toBuffer({ resolveWithObject: true }),
  )
  const { width, height: rows } = info
  const background = new Uint8Array(width * rows)
  const nearWhite = (index) => data[index * 4] > 236 && data[index * 4 + 1] > 236 && data[index * 4 + 2] > 236
  const queue = []
  const visit = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= rows) return
    const index = y * width + x
    if (background[index] || !nearWhite(index)) return
    background[index] = 1
    queue.push(index)
  }
  for (let x = 0; x < width; x++) (visit(x, 0), visit(x, rows - 1))
  for (let y = 0; y < rows; y++) (visit(0, y), visit(width - 1, y))
  while (queue.length) {
    const index = queue.pop()
    const x = index % width
    const y = (index - x) / width
    ;(visit(x + 1, y), visit(x - 1, y), visit(x, y + 1), visit(x, y - 1))
  }
  const alpha = Buffer.alloc(width * rows)
  for (let index = 0; index < alpha.length; index++) alpha[index] = background[index] ? 0 : 255
  const softAlpha = await sharp(alpha, { raw: { width, height: rows, channels: 1 } })
    .blur(0.6)
    .extractChannel(0)
    .raw()
    .toBuffer()
  for (let index = 0; index < alpha.length; index++) data[index * 4 + 3] = softAlpha[index]
  return {
    data: await sharp(data, { raw: { width, height: rows, channels: 4 } })
      .png()
      .toBuffer(),
    info: { width, height: rows },
  }
}

// The hero: the three weight-research vials standing in the storefront's alpine artwork.
{
  const width = 1200
  const height = 560
  const alpine = await sharp(path.join(IMAGES, "vetud-alpine-landscape.webp"))
    .extract({ left: 0, top: 260, width: 1536, height: 717 })
    .resize(width, height)
    .toBuffer()
  const vials = [
    { file: "semaglutide-vial.webp", height: 330, base: 520 },
    { file: "retatrutide-vial.webp", height: 400, base: 540 },
    { file: "tirzepatide-vial.webp", height: 330, base: 520 },
  ]
  const pictures = await Promise.all(vials.map((vial) => cutOut(vial.file, vial.height)))
  // Centre the middle vial; the other two sit either side of it with a small gap.
  const middle = pictures[1].info.width
  const middleLeft = Math.round((width - middle) / 2)
  const positions = [middleLeft - pictures[0].info.width - 28, middleLeft, middleLeft + middle + 28]
  // A soft shadow under each vial, so they stand on the snow rather than float.
  const shadow = await sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
        pictures
          .map((picture, index) => {
            const cx = positions[index] + picture.info.width / 2
            return `<ellipse cx="${cx}" cy="${vials[index].base - 4}" rx="${picture.info.width * 0.52}" ry="14" fill="#15265e" fill-opacity="0.22"/>`
          })
          .join("") +
        "</svg>",
    ),
  )
    .blur(9)
    .png()
    .toBuffer()
  await sharp(alpine)
    .composite([
      { input: shadow, left: 0, top: 0 },
      ...pictures.map((picture, index) => ({
        input: picture.data,
        left: positions[index],
        top: vials[index].base - picture.info.height,
      })),
    ])
    .flatten({ background: WHITE })
    .jpeg(jpeg)
    .toFile(path.join(OUT, "best-sellers-hero.jpg"))
  made.push("best-sellers-hero.jpg")
}

// One picture per product card, like the storefront's cards: the dual-chamber vial and the vial side
// by side on white. 520×400, shown at 260×200.
for (const handle of ["retatrutide", "tirzepatide", "semaglutide", "bpc-157", "ghk-cu", "melanotan-ii"]) {
  const width = 520
  const height = 400
  const pen = await trimmed(`${handle}-pen.webp`, 340)
  const vial = await trimmed(`${handle}-vial.webp`, 270)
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
