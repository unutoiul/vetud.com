import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import {
  findReceiptBeslimnowOrderStep,
  findReceiptShopOrderStep,
  listOrderReceiptsStep,
  notifyReceiptOwnerStep,
  savePaymentReceiptStep,
  type ReceiptProof,
} from "./steps/payment-receipt"

/**
 * Paying by Wise or bank transfer (owner, 2026-12-23): after ordering, the buyer uploads the receipt
 * of their transfer. It is kept with the order and emailed to the owner, who checks Wise and then
 * marks the order paid as before. A receipt never marks anything paid by itself.
 */

/** For the shop's receipt page: the order's number, amount and the receipts already sent. */
export const findShopReceiptOrderWorkflow = createWorkflow(
  "find-shop-receipt-order",
  function (input: ReceiptProof) {
    const order = findReceiptShopOrderStep(input)
    const receipts = listOrderReceiptsStep(order)
    return new WorkflowResponse(transform({ order, receipts }, ({ order, receipts }) => ({ order, receipts })))
  },
)

type Upload = { file_name: string; data: string }

export const uploadShopPaymentReceiptWorkflow = createWorkflow(
  "upload-shop-payment-receipt",
  function (input: ReceiptProof & Upload) {
    const order = findReceiptShopOrderStep(input)
    const receipt = savePaymentReceiptStep(
      transform({ order, input }, ({ order, input }) => ({ order, file_name: input.file_name, data: input.data })),
    )
    notifyReceiptOwnerStep(transform({ order, receipt }, ({ order, receipt }) => ({ order, receipt_id: receipt.id })))
    const receipts = listOrderReceiptsStep(order)
    return new WorkflowResponse(receipts)
  },
)

/** BeSlimNow's order page: which receipts its buyer has sent. */
export const listBeslimnowReceiptsWorkflow = createWorkflow(
  "list-beslimnow-receipts",
  function (input: { order_number: string }) {
    const order = findReceiptBeslimnowOrderStep(input)
    return new WorkflowResponse(listOrderReceiptsStep(order))
  },
)

export const uploadBeslimnowPaymentReceiptWorkflow = createWorkflow(
  "upload-beslimnow-payment-receipt",
  function (input: { order_number: string } & Upload) {
    const order = findReceiptBeslimnowOrderStep(input)
    const receipt = savePaymentReceiptStep(
      transform({ order, input }, ({ order, input }) => ({ order, file_name: input.file_name, data: input.data })),
    )
    notifyReceiptOwnerStep(transform({ order, receipt }, ({ order, receipt }) => ({ order, receipt_id: receipt.id })))
    const receipts = listOrderReceiptsStep(order)
    return new WorkflowResponse(receipts)
  },
)
