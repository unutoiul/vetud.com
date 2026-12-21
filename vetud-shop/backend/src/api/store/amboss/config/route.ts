import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ambossAllowedFor, getAmbossConfig } from "../../../../lib/amboss-config"

/** Site-wide: whether every shopper may pay with USDT (false while it's limited to testers). */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  res.json({ enabled: ambossAllowedFor(getAmbossConfig(), null) })
}
