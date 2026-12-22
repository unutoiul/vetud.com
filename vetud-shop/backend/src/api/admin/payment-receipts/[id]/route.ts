import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PAYMENT_RECEIPT_MODULE } from "../../../../modules/payment-receipt"
import type PaymentReceiptModuleService from "../../../../modules/payment-receipt/service"

/**
 * GET /admin/payment-receipts/:id: the receipt file itself, opened in the browser (?download=1 saves
 * it). Admin-only, like every /admin route.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<PaymentReceiptModuleService>(PAYMENT_RECEIPT_MODULE)
  const receipt = await service.retrievePaymentReceipt(req.params.id)
  const disposition = req.query.download === "1" ? "attachment" : "inline"
  res.setHeader("Content-Type", receipt.mime_type)
  res.setHeader("Content-Disposition", `${disposition}; filename="${receipt.file_name.replace(/"/g, "")}"`)
  // The type was read from the file's own bytes on upload (a PDF or a picture), so the browser keeps to it.
  res.setHeader("X-Content-Type-Options", "nosniff")
  res.setHeader("Cache-Control", "private, no-store")
  res.send(Buffer.from(receipt.content, "base64"))
}
