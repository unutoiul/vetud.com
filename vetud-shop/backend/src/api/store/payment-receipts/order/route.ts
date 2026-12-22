import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { wiseLinkLabel, wisePayUrl } from "../../../../lib/payment-receipts"
import { findShopReceiptOrderWorkflow } from "../../../../workflows/payment-receipt"
import type { StoreReceiptOrderBody } from "../validators"

/**
 * POST /store/payment-receipts/order: what the receipt page shows (the link in the order email):
 * the amount, the reference, the Wise link and the receipts already sent. A POST, so the email
 * address used as proof never sits in a URL or a log.
 */
export async function POST(req: AuthenticatedMedusaRequest<StoreReceiptOrderBody>, res: MedusaResponse) {
  const { result } = await findShopReceiptOrderWorkflow(req.scope).run({
    input: { ...req.validatedBody, customer_id: req.auth_context?.actor_id || undefined },
  })
  const { order, receipts } = result
  res.json({
    order: {
      id: order.order_ref,
      number: order.order_number,
      total: order.total,
      currency_code: order.currency_code,
      manual_payment: order.manual_payment,
      paid: order.paid,
      canceled: order.canceled,
    },
    receipts: receipts.map(({ id, file_name, uploaded_at }) => ({ id, file_name, uploaded_at })),
    wise: { url: wisePayUrl(), label: wiseLinkLabel() },
  })
}
