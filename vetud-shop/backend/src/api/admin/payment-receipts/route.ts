import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PAYMENT_RECEIPT_MODULE } from "../../../modules/payment-receipt"
import type PaymentReceiptModuleService from "../../../modules/payment-receipt/service"

/**
 * GET /admin/payment-receipts: the receipts buyers uploaded after paying by Wise or bank transfer,
 * newest first, without their files (GET /admin/payment-receipts/:id opens one).
 * ?order_id=<Medusa order id> lists one shop order's; otherwise the latest 200 of both sites.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<PaymentReceiptModuleService>(PAYMENT_RECEIPT_MODULE)
  const orderId = typeof req.query.order_id === "string" ? req.query.order_id : undefined
  const receipts = await service.listPaymentReceipts(orderId ? { site: "shop", order_ref: orderId } : {}, {
    select: ["id", "site", "order_ref", "order_number", "email", "file_name", "mime_type", "size", "uploaded_at"],
    order: { uploaded_at: "DESC" },
    take: 200,
  })
  res.json({ receipts })
}
