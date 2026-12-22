import { model } from "@medusajs/framework/utils"

/**
 * A payment receipt a buyer uploaded after paying by Wise or bank transfer, for the shop (a Medusa
 * order) or the BeSlimNow pen page (a beslimnow_orders row). The file itself is kept here, base64,
 * not in the file module, because that one serves every file publicly at /static and a receipt can
 * show the buyer's bank details. Receipts are only read in Admin (Orders, and Payment receipts) and
 * arrive in the owner's inbox as an attachment.
 *
 * A receipt proves nothing by itself: the owner checks the money in Wise before shipping.
 */
const PaymentReceipt = model
  .define(
    { name: "PaymentReceipt", tableName: "payment_receipt" },
    {
      id: model.id({ prefix: "prcpt" }).primaryKey(),
      site: model.enum(["shop", "beslimnow"]),
      // The Medusa order id (shop) or the BeSlimNow order number.
      order_ref: model.text(),
      // What the buyer and the owner call the order: "#27" or "VP-261223-AB2C".
      order_number: model.text(),
      email: model.text(),
      file_name: model.text(),
      mime_type: model.text(),
      size: model.number(),
      content: model.text(),
      uploaded_at: model.dateTime(),
    },
  )
  .indexes([{ on: ["site", "order_ref"] }])

export default PaymentReceipt
