import { createHmac, timingSafeEqual } from "node:crypto"
import { MedusaError } from "@medusajs/framework/utils"

/**
 * Paying by Wise (owner, 2026-12-23): bank-transfer orders on the shop and on BeSlimNow show the
 * owner's Wise QR code and link, and the buyer uploads the receipt afterwards. The link is public
 * (it is printed under the QR code), so it lives here, not in a secret. WISE_PAY_URL overrides it.
 * The owner's name is never shown on our pages; Wise's own page shows it to whoever pays.
 */
export const WISE_PAY_URL = "https://wise.com/pay/me/lucasf1753"

export const wisePayUrl = () => process.env.WISE_PAY_URL?.trim() || WISE_PAY_URL

/** "wise.com/pay/me/lucasf1753": the link as printed under the QR code. */
export const wiseLinkLabel = () => wisePayUrl().replace(/^https?:\/\//, "")

/** The largest receipt we keep: a phone photo or a bank's PDF fits easily. */
export const RECEIPT_MAX_BYTES = 8 * 1024 * 1024

const KINDS = [
  { mime: "application/pdf", ext: "pdf", test: (b: Buffer) => b.subarray(0, 5).toString("latin1") === "%PDF-" },
  {
    mime: "image/png",
    ext: "png",
    test: (b: Buffer) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  { mime: "image/jpeg", ext: "jpg", test: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: "image/webp",
    ext: "webp",
    test: (b: Buffer) =>
      b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP",
  },
  {
    // iPhone photos.
    mime: "image/heic",
    ext: "heic",
    test: (b: Buffer) =>
      b.subarray(4, 8).toString("latin1") === "ftyp" &&
      ["heic", "heix", "hevc", "heim", "heis", "mif1", "msf1"].includes(b.subarray(8, 12).toString("latin1")),
  },
]

export type ReceiptFile = { file_name: string; mime_type: string; size: number; content: string }

/**
 * Checks an uploaded receipt (base64) and names it. The type comes from the file's own first bytes,
 * never from what the browser said, so only PDFs and pictures are kept.
 */
export function readReceiptFile(name: string, base64: string): ReceiptFile {
  const bytes = Buffer.from(base64, "base64")
  if (!bytes.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The file is empty.")
  if (bytes.length > RECEIPT_MAX_BYTES)
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "The file is larger than 8 MB.")
  const kind = KINDS.find((candidate) => candidate.test(bytes))
  if (!kind)
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Upload a photo or screenshot (JPG, PNG, WEBP, HEIC) or a PDF of your receipt.",
    )
  const base =
    name
      .split(/[\\/]/)
      .pop()!
      .replace(/\.[^.]*$/, "")
      .replace(/[^\p{L}\p{N} ._-]+/gu, "")
      .trim()
      .slice(0, 80) || "receipt"
  return { file_name: `${base}.${kind.ext}`, mime_type: kind.mime, size: bytes.length, content: bytes.toString("base64") }
}

function secret() {
  const value = process.env.JWT_SECRET
  if (!value) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "JWT_SECRET is not set.")
  return value
}

/** The key in an order email's "Upload your receipt" link, so the link works without signing in. */
export function receiptKey(orderId: string) {
  return createHmac("sha256", secret()).update(`payment-receipt:${orderId}`).digest("base64url")
}

export function isValidReceiptKey(orderId: string, key: unknown) {
  if (typeof key !== "string" || !key || !process.env.JWT_SECRET) return false
  const expected = Buffer.from(receiptKey(orderId))
  const given = Buffer.from(key)
  return expected.length === given.length && timingSafeEqual(expected, given)
}

/**
 * The storefront page the email links to: upload a receipt for this order. Without JWT_SECRET there
 * is no key, and the page asks for the order's email address instead.
 */
export function receiptPageUrl(storefrontUrl: string, orderId: string) {
  const query = new URLSearchParams({ order: orderId })
  if (process.env.JWT_SECRET) query.set("key", receiptKey(orderId))
  return `${storefrontUrl}/order/receipt?${query}`
}
