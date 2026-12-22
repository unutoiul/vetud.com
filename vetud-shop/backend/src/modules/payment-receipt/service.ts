import { MedusaService } from "@medusajs/framework/utils"
import PaymentReceipt from "./models/payment-receipt"

class PaymentReceiptModuleService extends MedusaService({ PaymentReceipt }) {}

export default PaymentReceiptModuleService
