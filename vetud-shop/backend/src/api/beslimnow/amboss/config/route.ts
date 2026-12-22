import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { beslimnowAmbossAvailable } from "../../../../workflows/beslimnow-amboss"

/** Whether this buyer may pay a BeSlimNow order with Amboss (server to server; see ../../guard.ts). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  const email = typeof req.query.email === "string" ? req.query.email : ""
  const country = typeof req.query.country === "string" ? req.query.country : ""
  res.json(await beslimnowAmbossAvailable(email, country))
}
