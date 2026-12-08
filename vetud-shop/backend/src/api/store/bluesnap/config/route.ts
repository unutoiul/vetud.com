import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getBlueSnapPublicConfig } from "../../../../lib/bluesnap-config"

/** Whether card / Apple Pay checkout is on, and for which currencies. Never the API credentials. */
export const GET = async (_req: MedusaRequest, res: MedusaResponse) => {
  res.setHeader("Cache-Control", "no-store")
  res.json(getBlueSnapPublicConfig())
}
