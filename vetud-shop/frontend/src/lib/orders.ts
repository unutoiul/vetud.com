import type { HttpTypes } from "@medusajs/types"

export type ShipmentLabel = { tracking_number?: string | null; tracking_url?: string | null }
export type OrderShipment = {
  id: string
  packed_at?: string | Date | null
  shipped_at?: string | Date | null
  delivered_at?: string | Date | null
  canceled_at?: string | Date | null
  labels?: ShipmentLabel[] | null
}
/** "manual" is Wise; "online" is Cash App (Amboss) or MakePay crypto. */
export type CustomerPaymentSummary = {
  method: "manual" | "online" | "unknown"
  review?: "requires_review" | "canceled"
  checkout_url?: string
}
export type CustomerOrder = Omit<HttpTypes.StoreOrder, "fulfillments"> & {
  fulfillments?: OrderShipment[]
  payment_summary?: CustomerPaymentSummary
}
export type CustomerOrdersResponse = { orders: CustomerOrder[]; count: number; offset: number; limit: number }

export function orderNumber(order: Pick<CustomerOrder, "id" | "display_id" | "custom_display_id">) {
  return order.custom_display_id || (order.display_id != null ? `#${order.display_id}` : order.id)
}

export function paymentLabel(status: string) {
  const labels: Record<string, string> = {
    not_paid: "Awaiting payment",
    awaiting: "Awaiting payment",
    authorized: "Payment authorized",
    partially_authorized: "Partially authorized",
    captured: "Paid",
    partially_captured: "Partially paid",
    partially_refunded: "Partially refunded",
    refunded: "Refunded",
    canceled: "Payment canceled",
    requires_action: "Payment needs attention",
  }
  return labels[status] ?? "Payment processing"
}

export function orderPaymentLabel(order: Pick<CustomerOrder, "payment_status" | "payment_summary">) {
  const review = order.payment_summary?.review
  if (review === "requires_review") return "Payment needs review"
  if (review === "canceled") return "Payment canceled"
  return paymentLabel(order.payment_status)
}

export function orderPaymentNotice(order: Pick<CustomerOrder, "payment_summary">) {
  switch (order.payment_summary?.review) {
    case "requires_review":
      return "We need to verify this payment. Please contact us before submitting another payment."
    case "canceled":
      return "This payment was canceled. Contact us if you still want to proceed with the order."
    default:
      return null
  }
}

/** An unpaid Wise order's confirmation: the buyer pays and uploads the receipt on that page. */
export const WISE_PAYMENT_MESSAGE =
  "Your items are reserved. Pay with Wise below, then upload your receipt here. We ship as soon as the payment is confirmed."

/** The confirmation page's payment line. Never infer payment success from a return URL's ?paid=1 flag. */
export function confirmationPayment(
  order: Pick<CustomerOrder, "payment_status" | "payment_summary">,
  authoritative = true,
) {
  if (!authoritative || !order.payment_summary)
    return {
      paid: false,
      manual: false,
      message:
        "Your order was received. Check your order history or confirmation email for its current payment status; do not submit another payment while it is being checked.",
    }
  const summary = order.payment_summary
  if (summary.review === "requires_review")
    return {
      paid: false,
      manual: false,
      message:
        "Your payment needs review. Any unshipped items are on hold. Please contact support before submitting another payment.",
    }
  if (summary.review === "canceled")
    return {
      paid: false,
      manual: false,
      message: "This payment was canceled. Contact support before attempting another payment.",
    }
  if (["refunded", "partially_refunded", "canceled"].includes(order.payment_status))
    return {
      paid: false,
      manual: false,
      message:
        "Your payment has been refunded, partially refunded or canceled. View your order history for its current status, or contact support if you need help.",
    }
  const paid = order.payment_status === "captured"
  const manual = ["not_paid", "awaiting", "authorized"].includes(order.payment_status) && summary.method === "manual"
  if (paid)
    return {
      paid,
      manual: false,
      message:
        "Your payment is confirmed. We will prepare your order and email you the tracking details when it ships.",
    }
  return {
    paid,
    manual,
    message: manual
      ? WISE_PAYMENT_MESSAGE
      : "Check your order history or selected payment provider for the current payment status. Do not make an additional bank transfer.",
  }
}

export function deliveryLabel(order: Pick<CustomerOrder, "status" | "fulfillment_status">) {
  if (order.status === "canceled") return "Order canceled"
  const labels: Record<string, string> = {
    not_fulfilled: "Processing",
    partially_fulfilled: "Partially packed",
    fulfilled: "Packed",
    partially_shipped: "Partially shipped",
    shipped: "Shipped",
    partially_delivered: "Partially delivered",
    delivered: "Delivered",
    canceled: "Shipment canceled",
  }
  return labels[order.fulfillment_status] ?? "Processing"
}

export function shipmentLabel(shipment: OrderShipment) {
  if (shipment.canceled_at) return "Canceled"
  if (shipment.delivered_at) return "Delivered"
  if (shipment.shipped_at) return "Shipped"
  return "Preparing shipment"
}

export function normalizeTrackingNumber(value: string) {
  const cleaned = value.replace(/\s/g, "")
  return /^[A-Za-z0-9-]{5,50}$/.test(cleaned) ? cleaned : ""
}

/** Carrier data is untrusted. Never render script URLs or credential-bearing links. */
export function trackingLink(label: ShipmentLabel): { href: string; external: boolean } | null {
  if (label.tracking_url) {
    try {
      const url = new URL(label.tracking_url)
      if (["https:", "http:"].includes(url.protocol) && !url.username && !url.password) {
        return { href: url.href, external: true }
      }
    } catch {
      // An absent/invalid carrier URL can still be tracked using its parcel number.
    }
  }
  const number = normalizeTrackingNumber(label.tracking_number ?? "")
  return number ? { href: `/tracking?number=${encodeURIComponent(number)}`, external: false } : null
}

export function activeShipments(order: Pick<CustomerOrder, "fulfillments">) {
  return (order.fulfillments ?? []).filter((shipment) => !shipment.canceled_at)
}
