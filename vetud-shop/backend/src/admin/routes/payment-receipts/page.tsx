import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Receipt } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Table, Text } from "@medusajs/ui"
import { useEffect, useState } from "react"
import { fileSize, listReceipts, receiptUrl, uploadedAt, type AdminReceipt } from "../../lib/payment-receipts"

/**
 * Every receipt buyers uploaded after paying by Wise or bank transfer, on the shop and on BeSlimNow
 * (whose orders aren't Medusa orders, so this is where to find theirs). Newest first.
 */
const PaymentReceiptsPage = () => {
  const [receipts, setReceipts] = useState<AdminReceipt[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    listReceipts()
      .then((list) => !cancelled && setReceipts(list))
      .catch((failure: Error) => !cancelled && setError(failure.message))
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Payment receipts</Heading>
        <Text size="small" className="text-ui-fg-subtle mt-1 max-w-2xl">
          Buyers who chose Wise or bank transfer upload their receipt after ordering. A receipt can be edited or fake:
          check that the amount arrived in Wise with the order number as reference, then mark the order paid.
        </Text>
      </div>
      {error ? (
        <Text size="small" className="text-ui-fg-error px-6 py-4">
          {error}
        </Text>
      ) : receipts === null ? (
        <Text size="small" className="text-ui-fg-subtle px-6 py-4">
          Loading…
        </Text>
      ) : !receipts.length ? (
        <Text size="small" className="text-ui-fg-subtle px-6 py-4">
          No receipts yet.
        </Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Order</Table.HeaderCell>
              <Table.HeaderCell>Site</Table.HeaderCell>
              <Table.HeaderCell>Buyer</Table.HeaderCell>
              <Table.HeaderCell>File</Table.HeaderCell>
              <Table.HeaderCell>Uploaded</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {receipts.map((receipt) => (
              <Table.Row key={receipt.id}>
                <Table.Cell>
                  {receipt.site === "shop" ? (
                    <a href={`/app/orders/${receipt.order_ref}`} className="text-ui-fg-interactive hover:underline">
                      {receipt.order_number}
                    </a>
                  ) : (
                    receipt.order_number
                  )}
                </Table.Cell>
                <Table.Cell>
                  <Badge size="2xsmall" color={receipt.site === "shop" ? "blue" : "purple"}>
                    {receipt.site === "shop" ? "Shop" : "BeSlimNow"}
                  </Badge>
                </Table.Cell>
                <Table.Cell>{receipt.email}</Table.Cell>
                <Table.Cell>
                  {receipt.file_name} · {fileSize(receipt.size)}
                </Table.Cell>
                <Table.Cell>{uploadedAt(receipt.uploaded_at)}</Table.Cell>
                <Table.Cell className="text-right">
                  <Button size="small" variant="secondary" asChild>
                    <a href={receiptUrl(receipt.id)} target="_blank" rel="noreferrer">
                      Open
                    </a>
                  </Button>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Payment receipts", icon: Receipt })
export default PaymentReceiptsPage
