import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { openBeslimnowInvoiceWorkflow } from "../../../../workflows/beslimnow-amboss"
import type { BeslimnowInvoiceBody } from "./validators"

/** Opens the Amboss invoice for one try at paying a BeSlimNow order (server to server). */
export async function POST(req: MedusaRequest<BeslimnowInvoiceBody>, res: MedusaResponse) {
  const { result } = await openBeslimnowInvoiceWorkflow(req.scope).run({ input: req.validatedBody })
  res.json({ invoice: result })
}
