import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { findPercentCode } from "../../../../lib/promo-codes"

/**
 * Whether a discount code typed on BeSlimNow is a live Medusa promotion, and how much it takes off
 * (server to server; see ../../guard.ts). Unknown codes answer `{ valid: false }`, not 404.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  const found = await findPercentCode(req.scope, String(req.params.code ?? ""))
  res.json(found ? { valid: true, code: found.code, percent: found.percent } : { valid: false })
}
