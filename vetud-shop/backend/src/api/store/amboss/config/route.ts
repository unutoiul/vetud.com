import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ambossAllowedFor, getAmbossConfig } from "../../../../lib/amboss-config"

/**
 * Site-wide, for the payment logos: whether every shopper in ?country= may pay with Amboss (false
 * while it's limited to testers, and outside the US: Cash App is a US app).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  const country = typeof req.query.country === "string" ? req.query.country : null
  res.json({ enabled: ambossAllowedFor(getAmbossConfig(), null, country) })
}
