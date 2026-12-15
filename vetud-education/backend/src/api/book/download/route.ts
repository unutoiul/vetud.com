import { createReadStream } from "node:fs"
import { stat } from "node:fs/promises"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BOOK, bookFallbackKeyMatches, bookPdfPath, hostedBookUrl, paidBookSession } from "../../../lib/book"

/**
 * The link in the buyer's email. It checks the Stripe payment, then sends the PDF (or forwards to
 * BOOK_DOWNLOAD_URL). It sits outside /store so a plain link works without a publishable key.
 * ?key= is the template's fallback link for Resend test sends (see bookFallbackKeyMatches).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store")
  res.setHeader("X-Robots-Tag", "noindex")
  const sessionId = typeof req.query.session_id === "string" ? req.query.session_id.trim() : ""
  const key = typeof req.query.key === "string" ? req.query.key.trim() : ""
  const allowed = key ? bookFallbackKeyMatches(key) : !!(await paidBookSession(sessionId))
  if (!allowed) {
    res
      .status(403)
      .json({
        message: "This download link isn't valid. Use the link from your email, or contact us at contact@vetud.com.",
      })
    return
  }
  const hosted = hostedBookUrl()
  if (hosted) {
    res.redirect(302, hosted)
    return
  }
  const path = bookPdfPath()
  if (!path) {
    res
      .status(503)
      .json({
        message: "The book isn't available right now. Please write to contact@vetud.com and we'll send it to you.",
      })
    return
  }
  const { size } = await stat(path)
  res.setHeader("Content-Type", "application/pdf")
  res.setHeader("Content-Length", String(size))
  res.setHeader("Content-Disposition", `attachment; filename="${BOOK.downloadName}"`)
  createReadStream(path).pipe(res)
}
