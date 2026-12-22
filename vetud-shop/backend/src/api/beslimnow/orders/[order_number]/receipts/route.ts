import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listBeslimnowReceiptsWorkflow, uploadBeslimnowPaymentReceiptWorkflow } from "../../../../../workflows/payment-receipt"
import type { BeslimnowReceiptBody } from "./validators"

/**
 * The BeSlimNow order page's Wise receipts (server to server; see ../../../guard.ts). That site
 * checks the buyer's order key first. GET lists what was sent, POST adds one and tells the owner.
 */
const summary = (receipts: { id: string; file_name: string; uploaded_at: Date }[]) =>
  receipts.map(({ id, file_name, uploaded_at }) => ({ id, file_name, uploaded_at }))

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { result } = await listBeslimnowReceiptsWorkflow(req.scope).run({
    input: { order_number: req.params.order_number },
  })
  res.json({ receipts: summary(result) })
}

export async function POST(req: MedusaRequest<BeslimnowReceiptBody>, res: MedusaResponse) {
  const { result } = await uploadBeslimnowPaymentReceiptWorkflow(req.scope).run({
    input: { order_number: req.params.order_number, ...req.validatedBody },
  })
  res.json({ receipts: summary(result) })
}
