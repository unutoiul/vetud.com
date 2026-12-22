import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import { useEffect, useState } from "react"
import { fileSize, listReceipts, receiptUrl, uploadedAt, type AdminReceipt } from "../lib/payment-receipts"

/**
 * The Wise / bank-transfer receipts the buyer uploaded for this order (2026-12-23). A receipt is not
 * proof of payment: check Wise for the amount and the order number before marking the order paid.
 */
const OrderPaymentReceipts = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const [loaded, setLoaded] = useState<{ id: string; receipts: AdminReceipt[] | null; error?: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    listReceipts(order.id)
      .then((receipts) => !cancelled && setLoaded({ id: order.id, receipts }))
      .catch((error: Error) => !cancelled && setLoaded({ id: order.id, receipts: null, error: error.message }))
    return () => {
      cancelled = true
    }
  }, [order.id])

  const current = loaded?.id === order.id ? loaded : null
  const receipts = current?.receipts ?? []
  const manual = order.payment_collections?.some((collection) =>
    collection.payments?.some((payment) => payment.provider_id === "pp_system_default"),
  )
  // Card and crypto orders never have one: no empty box on their page.
  if (!receipts.length && !manual && !current?.error) return null

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Payment receipt</Heading>
        <Text size="small" className="text-ui-fg-subtle mt-1">
          {receipts.length
            ? `Check Wise for ${order.display_id ? `#${order.display_id}` : "this order"} before you mark it paid.`
            : "Wise / bank transfer. The buyer hasn't uploaded a receipt yet."}
        </Text>
      </div>
      {current?.error ? (
        <Text size="small" className="text-ui-fg-error px-6 py-4">
          {current.error}
        </Text>
      ) : null}
      {receipts.map((receipt) => (
        <div key={receipt.id} className="flex items-center justify-between gap-3 px-6 py-3">
          <div className="min-w-0">
            <Text size="small" weight="plus" className="truncate">
              {receipt.file_name}
            </Text>
            <Text size="xsmall" className="text-ui-fg-subtle">
              {uploadedAt(receipt.uploaded_at)} · {fileSize(receipt.size)}
            </Text>
          </div>
          <Button size="small" variant="secondary" asChild>
            <a href={receiptUrl(receipt.id)} target="_blank" rel="noreferrer">
              Open
            </a>
          </Button>
        </div>
      ))}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "order.details.side.before" })
export default OrderPaymentReceipts
