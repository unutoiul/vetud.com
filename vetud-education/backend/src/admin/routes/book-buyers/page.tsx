import { defineRouteConfig } from "@medusajs/admin-sdk"
import { BookOpen } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Table, Text } from "@medusajs/ui"
import { useEffect, useState } from "react"

type Contact = {
  id: string
  email: string
  site: "education" | "shop"
  country: string | null
  purchased: boolean
  purchased_at: string | null
  amount: number | null
  currency: string | null
  requested_at: string | null
  checkout_started_at: string | null
}

type Report = { contacts: Contact[]; bought: number; started: number; limit: number; offset: number }
type Filter = "all" | "bought" | "started"

// The dashboard is served by the backend, so the admin session cookie authenticates these calls.
async function loadContacts(filter: Filter, offset: number): Promise<Report> {
  const query = new URLSearchParams({
    offset: String(offset),
    ...(filter === "all" ? {} : { bought: String(filter === "bought") }),
  })
  const response = await fetch(`/admin/book-contacts?${query}`, { credentials: "include" })
  if (!response.ok) throw new Error(`Request failed (${response.status})`)
  return response.json() as Promise<Report>
}

const when = (value: string | null) => (value ? new Date(value).toLocaleString() : "—")

function money(amount: number | null, currency: string | null) {
  if (amount === null) return ""
  return ` · ${(amount / 100).toFixed(2)} ${(currency ?? "usd").toUpperCase()}`
}

/** Who bought the PDF book, and who asked for it or opened the payment page without paying. */
const BookBuyersPage = () => {
  const [filter, setFilter] = useState<Filter>("all")
  const [offset, setOffset] = useState(0)
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    loadContacts(filter, offset)
      .then((data) => {
        if (cancelled) return
        setReport(data)
        setError(null)
      })
      .catch((failure: Error) => !cancelled && setError(failure.message))
    return () => {
      cancelled = true
    }
  }, [filter, offset])

  const totals = report ? { all: report.bought + report.started, bought: report.bought, started: report.started } : null
  const total = totals?.[filter] ?? 0
  const filters: { value: Filter; label: string }[] = [
    { value: "all", label: "Everyone" },
    { value: "bought", label: "Bought" },
    { value: "started", label: "Started, not bought" },
  ]

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Book buyers</Heading>
          <Text size="small" className="text-ui-fg-subtle mt-1 max-w-2xl">
            Everyone who gave their email for the book, on vetud.com or from the shop. In Resend the same answer is
            book_purchased (true or false), and buyers are in the segment “Peptides - The Complete Guide - Ordered”.
          </Text>
        </div>
        <div className="flex flex-wrap gap-2">
          {filters.map(({ value, label }) => (
            <Button
              key={value}
              size="small"
              variant={filter === value ? "primary" : "secondary"}
              onClick={() => {
                setFilter(value)
                setOffset(0)
              }}
            >
              {label}
              {totals ? ` (${totals[value]})` : ""}
            </Button>
          ))}
        </div>
      </div>
      {error ? (
        <Text className="text-ui-fg-error px-6 py-4">{error}</Text>
      ) : !report ? (
        <Text className="text-ui-fg-subtle px-6 py-4">Loading…</Text>
      ) : !report.contacts.length ? (
        <Text className="text-ui-fg-subtle px-6 py-4">Nobody here yet.</Text>
      ) : (
        <>
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Email</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell>Came from</Table.HeaderCell>
                <Table.HeaderCell>Asked for the link</Table.HeaderCell>
                <Table.HeaderCell>Opened payment</Table.HeaderCell>
                <Table.HeaderCell>Paid</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {report.contacts.map((contact) => (
                <Table.Row key={contact.id}>
                  <Table.Cell>
                    <a className="text-ui-fg-interactive" href={`mailto:${contact.email}`}>
                      {contact.email}
                    </a>
                  </Table.Cell>
                  <Table.Cell>
                    <Badge size="xsmall" color={contact.purchased ? "green" : "blue"}>
                      {contact.purchased ? "Bought" : "Started"}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell>
                    {contact.site === "shop" ? "Shop" : "vetud.com"}
                    {contact.country ? ` · ${contact.country}` : ""}
                  </Table.Cell>
                  <Table.Cell>{when(contact.requested_at)}</Table.Cell>
                  <Table.Cell>{when(contact.checkout_started_at)}</Table.Cell>
                  <Table.Cell>
                    {contact.purchased
                      ? `${when(contact.purchased_at)}${money(contact.amount, contact.currency)}`
                      : "—"}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
          <Table.Pagination
            count={total}
            pageSize={report.limit}
            pageIndex={Math.floor(offset / report.limit)}
            pageCount={Math.max(1, Math.ceil(total / report.limit))}
            canPreviousPage={offset > 0}
            canNextPage={offset + report.limit < total}
            previousPage={() => setOffset(Math.max(0, offset - report.limit))}
            nextPage={() => setOffset(offset + report.limit)}
          />
        </>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Book buyers", icon: BookOpen })

export default BookBuyersPage
