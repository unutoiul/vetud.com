import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ambossCheckoutWorkflow } from "../../../../workflows/amboss-checkout"

/** The "Pay" link for a placed order: opens its hosted Bitcoin invoice on Amboss. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  res.setHeader("Referrer-Policy", "no-referrer")
  const { result } = await ambossCheckoutWorkflow(req.scope).run({
    input: {
      session_id: req.params.id,
      token: typeof req.query.token === "string" ? req.query.token : "",
      country: typeof req.query.country === "string" ? req.query.country.toLowerCase() : undefined,
    },
  })
  res.redirect(303, result.url)
}
