import assert from "node:assert/strict"
import { test } from "node:test"
import {
  activeShipments,
  confirmationPayment,
  deliveryLabel,
  normalizeTrackingNumber,
  orderNumber,
  orderPaymentLabel,
  orderPaymentNotice,
  paymentLabel,
  shipmentLabel,
  trackingLink,
} from "../src/lib/orders.ts"
import { parseOrderReceipt, receiptCartId, serializeOrderReceipt } from "../src/lib/order-receipt.ts"

test("order numbering preserves custom references and zero display IDs", () => {
  assert.equal(orderNumber({ id: "order_1", display_id: 0 }), "#0")
  assert.equal(orderNumber({ id: "order_1", display_id: 8, custom_display_id: "VT-8" }), "VT-8")
})

test("partial fulfillment and cancellation are not presented as fully shipped", () => {
  assert.equal(deliveryLabel({ status: "pending", fulfillment_status: "partially_shipped" }), "Partially shipped")
  assert.equal(deliveryLabel({ status: "pending", fulfillment_status: "partially_delivered" }), "Partially delivered")
  assert.equal(deliveryLabel({ status: "canceled", fulfillment_status: "shipped" }), "Order canceled")
  assert.equal(paymentLabel("partially_refunded"), "Partially refunded")
  assert.equal(paymentLabel("authorized"), "Payment authorized")
})

test("all active shipments are retained, canceled labels are omitted", () => {
  const shipments = [{ id: "old", canceled_at: "2026-01-01" }, { id: "one" }, { id: "two", shipped_at: "2026-01-02" }]
  assert.deepEqual(
    activeShipments({ fulfillments: shipments }).map(({ id }) => id),
    ["one", "two"],
  )
  assert.equal(shipmentLabel(shipments[1]), "Preparing shipment")
  assert.equal(shipmentLabel(shipments[2]), "Shipped")
  assert.equal(shipmentLabel({ id: "done", delivered_at: "2026-01-03" }), "Delivered")
})

test("number-only labels link to prefilled tracking without sending data to a carrier", () => {
  assert.deepEqual(trackingLink({ tracking_number: "AB 123456789 GB" }), {
    href: "/tracking?number=AB123456789GB",
    external: false,
  })
  assert.equal(normalizeTrackingNumber("<script>"), "")
  assert.equal(normalizeTrackingNumber("A".repeat(51)), "")
  assert.equal(trackingLink({}), null)
})

test("untrusted carrier links cannot execute scripts or include credentials", () => {
  for (const tracking_url of [
    "javascript:alert(1)",
    "data:text/html,test",
    "//evil.example/test",
    "https://user:password@example.com",
    "/tracking",
    "not a URL",
  ]) {
    assert.equal(trackingLink({ tracking_url }), null)
    assert.deepEqual(trackingLink({ tracking_url, tracking_number: "AB12345" }), {
      href: "/tracking?number=AB12345",
      external: false,
    })
  }
  assert.deepEqual(trackingLink({ tracking_url: "https://carrier.example/track?id=AB12345" }), {
    href: "https://carrier.example/track?id=AB12345",
    external: true,
  })
})

test("unverified and canceled payments override the old captured label without hiding tracking", () => {
  for (const [review, label] of [
    ["requires_review", "Payment needs review"],
    ["canceled", "Payment canceled"],
  ]) {
    const order = {
      payment_status: "captured",
      payment_summary: { method: "online", review },
      fulfillments: [{ id: "shipment_one", shipped_at: "2026-01-01", labels: [{ tracking_number: "AB12345" }] }],
    }
    assert.equal(orderPaymentLabel(order), label)
    assert.ok(orderPaymentNotice(order))
    assert.equal(activeShipments(order).length, 1)
  }
  assert.equal(orderPaymentLabel({ payment_status: "refunded", payment_summary: { method: "online" } }), "Refunded")
  assert.equal(orderPaymentNotice({ payment_summary: { method: "online" } }), null)
})

const confirmation = (method, status = "not_paid") => ({ payment_status: status, payment_summary: { method } })

test("only Wise orders get Wise instructions, and only an authoritative capture shows as paid", () => {
  assert.equal(confirmationPayment(confirmation("manual")).manual, true)
  assert.equal(confirmationPayment(confirmation("manual"), false).manual, false)
  assert.equal(confirmationPayment(confirmation("manual", "refunded")).manual, false)
  assert.equal(confirmationPayment(confirmation("online")).manual, false)
  assert.equal(confirmationPayment({ ...confirmation("online"), paid: "1" }).paid, false)
  assert.equal(confirmationPayment(confirmation("online", "captured")).paid, true)
  assert.equal(confirmationPayment(confirmation("online", "captured"), false).paid, false)
  assert.equal(confirmationPayment({ payment_status: "captured" }).paid, false)
})

test("a payment under review or canceled never claims success", () => {
  for (const review of ["requires_review", "canceled"]) {
    const value = { payment_status: "captured", payment_summary: { method: "online", review } }
    assert.equal(confirmationPayment(value).paid, false)
    assert.equal(confirmationPayment(value).manual, false)
  }
})

test("offline receipts omit gateway data and cannot cross customer or order boundaries", () => {
  const raw = serializeOrderReceipt(
    {
      id: "order_one",
      email: "test@example.test",
      currency_code: "usd",
      payment_status: "captured",
      metadata: { secret: "private" },
      payment_collections: [{ payments: [{ data: { token: "private" } }] }],
      items: [
        {
          id: "item_one",
          title: "Sample",
          product_handle: "sample",
          thumbnail: "/images/sample.webp",
          metadata: { private: true },
        },
      ],
      shipping_address: { company: "Example laboratory", address_1: "Test street", metadata: { private: true } },
      shipping_methods: [{ name: "Courier", data: { private: true } }],
    },
    "cus_A",
  )
  const order = parseOrderReceipt(raw, "order_one", "cus_A")
  assert.equal(order.id, "order_one")
  assert.equal(order.payment_status, undefined)
  assert.equal(order.payment_collections, undefined)
  assert.equal(order.items[0].product_handle, "sample")
  assert.equal(order.items[0].thumbnail, "/images/sample.webp")
  assert.equal(order.shipping_address.company, "Example laboratory")
  assert.doesNotMatch(raw, /private|token|metadata|captured/)
  assert.equal(parseOrderReceipt(raw, "order_one", "cus_B"), null)
  assert.equal(parseOrderReceipt(raw, "order_two", "cus_A"), null)
  assert.equal(parseOrderReceipt(raw, "order_one"), null)
  assert.equal(parseOrderReceipt("broken json", "order_one", "cus_A"), null)
  assert.equal(parseOrderReceipt(JSON.stringify({ id: "order_one" }), "order_one", "cus_A"), null)
  const guestReceipt = serializeOrderReceipt({ id: "order_guest" }, undefined, "cart_guest")
  assert.equal(parseOrderReceipt(guestReceipt, "order_guest").id, "order_guest")
  assert.equal(parseOrderReceipt(guestReceipt, "order_guest", "cus_A"), null)
  assert.equal(receiptCartId(guestReceipt, "order_guest"), "cart_guest")
})
