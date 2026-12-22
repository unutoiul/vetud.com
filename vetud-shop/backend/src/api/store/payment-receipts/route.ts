import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { uploadShopPaymentReceiptWorkflow } from "../../../workflows/payment-receipt"
import type { StoreUploadReceiptBody } from "./validators"

/**
 * POST /store/payment-receipts: a buyer who paid by Wise or bank transfer sends the receipt
 * (base64). The order must be theirs: the key from their email, the order's email (the confirmation
 * page has it), or signed in to its account. The owner gets it by email and in Admin.
 */
export async function POST(req: AuthenticatedMedusaRequest<StoreUploadReceiptBody>, res: MedusaResponse) {
  const { result } = await uploadShopPaymentReceiptWorkflow(req.scope).run({
    input: { ...req.validatedBody, customer_id: req.auth_context?.actor_id || undefined },
  })
  res.json({ receipts: result.map(({ id, file_name, uploaded_at }) => ({ id, file_name, uploaded_at })) })
}
