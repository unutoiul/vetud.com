import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { paymentNotice } from "../../lib/payment-notice"
import { emailSettings, toPlain } from "../../lib/notifications"
import { isValidReceiptKey, readReceiptFile } from "../../lib/payment-receipts"
import { EmailTemplates } from "../../modules/resend/templates"
import { BESLIMNOW_MODULE } from "../../modules/beslimnow"
import type BeslimnowModuleService from "../../modules/beslimnow/service"
import { PAYMENT_RECEIPT_MODULE } from "../../modules/payment-receipt"
import type PaymentReceiptModuleService from "../../modules/payment-receipt/service"

export type ReceiptProof = {
  order_id: string
  /** The key from the order email's link. */
  key?: string
  /** The order's email, which the confirmation page has. */
  email?: string
  /** The signed-in member. */
  customer_id?: string
}

/** What the receipt page shows about the order: never the address or the items. */
export type ReceiptOrder = {
  site: "shop" | "beslimnow"
  order_ref: string
  order_number: string
  email: string
  total: number
  currency_code: string
  /** Bank transfer (Wise): the only orders a receipt is for. */
  manual_payment: boolean
  /** The owner already confirmed the payment. */
  paid: boolean
  canceled: boolean
}

type ShopOrderRow = {
  id: string
  display_id?: number | null
  email?: string | null
  customer_id?: string | null
  total?: number | string | null
  currency_code: string
  status?: string | null
  canceled_at?: string | Date | null
  payment_collections?: Parameters<typeof paymentNotice>[0]
}

const NOT_FOUND = () =>
  new MedusaError(MedusaError.Types.NOT_FOUND, "We couldn't find this order. Open the link in your order email.")

/**
 * A shop order, for a buyer who proves it's theirs: the key from their email, the order's email
 * address, or being signed in to the account it belongs to. Every refusal looks the same, so the
 * route can't be used to find out which orders exist.
 */
export const findReceiptShopOrderStep = createStep(
  "find-receipt-shop-order",
  async (input: ReceiptProof, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "display_id",
        "email",
        "customer_id",
        "total",
        "currency_code",
        "status",
        "canceled_at",
        "payment_collections.payments.provider_id",
        "payment_collections.payments.data",
        "payment_collections.payments.captured_at",
        "payment_collections.payment_sessions.provider_id",
      ],
      filters: { id: input.order_id },
    })
    const order = toPlain(data[0]) as ShopOrderRow | undefined
    if (!order?.email) throw NOT_FOUND()
    const email = order.email.trim().toLowerCase()
    const proven =
      isValidReceiptKey(order.id, input.key) ||
      (Boolean(input.email) && input.email!.trim().toLowerCase() === email) ||
      (Boolean(input.customer_id) && input.customer_id === order.customer_id)
    if (!proven) throw NOT_FOUND()

    const result: ReceiptOrder = {
      site: "shop",
      order_ref: order.id,
      order_number: order.display_id ? `#${order.display_id}` : order.id,
      email,
      total: Number(order.total ?? 0),
      currency_code: order.currency_code,
      manual_payment: paymentNotice(order.payment_collections).manual_payment,
      paid: Boolean(
        order.payment_collections?.some((collection) => collection?.payments?.some((payment) => payment?.captured_at)),
      ),
      canceled: order.status === "canceled" || Boolean(order.canceled_at),
    }
    return new StepResponse(result)
  },
)

/** A BeSlimNow order. Its site checks the buyer's key before it calls (see api/beslimnow/guard.ts). */
export const findReceiptBeslimnowOrderStep = createStep(
  "find-receipt-beslimnow-order",
  async (input: { order_number: string }, { container }) => {
    const service = container.resolve<BeslimnowModuleService>(BESLIMNOW_MODULE)
    const [order] = await service.listBeslimnowOrders({ order_number: input.order_number }, { take: 1 })
    if (!order) throw NOT_FOUND()
    const result: ReceiptOrder = {
      site: "beslimnow",
      order_ref: order.order_number,
      order_number: order.order_number,
      email: order.email.trim().toLowerCase(),
      total: Number(order.total),
      currency_code: order.currency,
      // Every BeSlimNow order can be paid by Wise until it's paid (online or by hand).
      manual_payment: true,
      paid: Boolean(order.paid_at) || order.status === "paid" || order.status === "shipped",
      canceled: order.status === "cancelled",
    }
    return new StepResponse(result)
  },
)

export type ReceiptSummary = { id: string; file_name: string; mime_type: string; size: number; uploaded_at: Date }

/** The receipts already sent for an order, without their files. */
export const listOrderReceiptsStep = createStep(
  "list-order-receipts",
  async (order: Pick<ReceiptOrder, "site" | "order_ref">, { container }) => {
    const service = container.resolve<PaymentReceiptModuleService>(PAYMENT_RECEIPT_MODULE)
    const receipts = await service.listPaymentReceipts(
      { site: order.site, order_ref: order.order_ref },
      { select: ["id", "file_name", "mime_type", "size", "uploaded_at"], order: { uploaded_at: "ASC" } },
    )
    return new StepResponse(receipts as ReceiptSummary[])
  },
)

/** A buyer may send a few files (a receipt and a screenshot, a second try), not an unlimited number. */
export const MAX_RECEIPTS_PER_ORDER = 5

/**
 * Keeps the receipt. Refused for an order that isn't paid by bank transfer, a cancelled one, or one
 * that already has MAX_RECEIPTS_PER_ORDER files.
 */
export const savePaymentReceiptStep = createStep(
  "save-payment-receipt",
  async (input: { order: ReceiptOrder; file_name: string; data: string }, { container }) => {
    const { order } = input
    if (order.canceled)
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This order was cancelled. Message us if you've paid.")
    if (!order.manual_payment)
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This order isn't paid by Wise or bank transfer.")
    if (order.paid)
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "We've already confirmed the payment for this order.")
    const service = container.resolve<PaymentReceiptModuleService>(PAYMENT_RECEIPT_MODULE)
    const [, count] = await service.listAndCountPaymentReceipts(
      { site: order.site, order_ref: order.order_ref },
      { select: ["id"] },
    )
    if (count >= MAX_RECEIPTS_PER_ORDER)
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "We already have several receipts for this order. Message us if you need to send another.",
      )
    const file = readReceiptFile(input.file_name, input.data)
    const receipt = await service.createPaymentReceipts({
      site: order.site,
      order_ref: order.order_ref,
      order_number: order.order_number,
      email: order.email,
      ...file,
      uploaded_at: new Date(),
    })
    // The file stays out of the workflow's own data: the owner's email reads it back by id.
    return new StepResponse(
      { id: receipt.id, file_name: file.file_name, mime_type: file.mime_type, size: file.size },
      receipt.id,
    )
  },
  async (id, { container }) => {
    if (!id) return
    await container.resolve<PaymentReceiptModuleService>(PAYMENT_RECEIPT_MODULE).deletePaymentReceipts(id)
  },
)

/**
 * Tells the owner, with the receipt attached and a link to the order in Admin. Without
 * STORE_OWNER_EMAIL nobody is told, but the receipt is still in Admin. A failed email doesn't undo
 * the upload: the buyer has done their part.
 */
export const notifyReceiptOwnerStep = createStep(
  "notify-receipt-owner",
  async (input: { order: ReceiptOrder; receipt_id: string }, { container }) => {
    const settings = emailSettings()
    if (!settings.ownerEmail) return new StepResponse(null)
    const receipts = container.resolve<PaymentReceiptModuleService>(PAYMENT_RECEIPT_MODULE)
    const receipt = await receipts.retrievePaymentReceipt(input.receipt_id)
    const { order } = input
    try {
      await container.resolve(Modules.NOTIFICATION).createNotifications({
        to: settings.ownerEmail,
        channel: "email",
        template: EmailTemplates.PAYMENT_RECEIPT_ADMIN,
        data: {
          site: order.site,
          order_number: order.order_number,
          customer_email: order.email,
          total: order.total,
          currency_code: order.currency_code,
          file_name: receipt.file_name,
          uploaded_at: new Date(receipt.uploaded_at).toISOString(),
          admin_url:
            order.site === "shop"
              ? `${settings.adminUrl}/app/orders/${order.order_ref}`
              : `${settings.adminUrl}/app/payment-receipts`,
        },
        attachments: [{ content: receipt.content, filename: receipt.file_name, content_type: receipt.mime_type }],
        trigger_type: "payment_receipt.uploaded",
        resource_id: order.order_ref,
        resource_type: order.site === "shop" ? "order" : "beslimnow_order",
      })
    } catch (error) {
      container
        .resolve(ContainerRegistrationKeys.LOGGER)
        .error(`Payment receipt ${receipt.id} for ${order.order_number}: the owner email failed: ${String(error)}`)
    }
    return new StepResponse(null)
  },
)
