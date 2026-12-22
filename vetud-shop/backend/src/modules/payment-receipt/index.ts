import { Module } from "@medusajs/framework/utils"
import PaymentReceiptModuleService from "./service"

/** Receipts uploaded after paying by Wise or bank transfer, for the shop and BeSlimNow (table payment_receipt). */
export const PAYMENT_RECEIPT_MODULE = "payment_receipt"

export default Module(PAYMENT_RECEIPT_MODULE, { service: PaymentReceiptModuleService })
