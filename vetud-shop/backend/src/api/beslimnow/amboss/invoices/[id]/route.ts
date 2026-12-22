import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { readBeslimnowInvoiceWorkflow } from "../../../../../workflows/beslimnow-amboss"

/** One BeSlimNow invoice and where it stands, read from Amboss (server to server). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  const { result } = await readBeslimnowInvoiceWorkflow(req.scope).run({ input: { id: req.params.id } })
  res.json({ invoice: result })
}
