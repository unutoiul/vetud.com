import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Users } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Table, Text } from "@medusajs/ui"
import { useEffect, useState } from "react"

type Status = "looking" | "started" | "ordered" | "paid"
type Source = "newsletter" | "account" | "checkout"

type Contact = {
  id: string
  email: string
  status: Status
  source: Source
  country: string | null
  orders: number
  last_order: number | null
  last_step_at: string
}

type Report = { contacts: Contact[]; counts: Record<Status, number>; limit: number; offset: number }

const STATUSES: { value: Status; label: string; hint: string; color: "grey" | "blue" | "orange" | "green" }[] = [
  { value: "looking", label: "Just looking", hint: "Left an email, no checkout", color: "grey" },
  { value: "started", label: "Started", hint: "Began checkout, no order", color: "blue" },
  { value: "ordered", label: "Ordered", hint: "Order placed, not paid yet", color: "orange" },
  { value: "paid", label: "Paid", hint: "A customer", color: "green" },
]

const SOURCES: Record<Source, string> = {
  newsletter: "Offers pop-up",
  account: "New account",
  checkout: "Checkout",
}

// The dashboard is served by the backend, so the admin session cookie authenticates these calls.
async function loadContacts(status: Status | null, offset: number): Promise<Report> {
  const query = new URLSearchParams({ offset: String(offset), ...(status ? { status } : {}) })
  const response = await fetch(`/admin/shop-contacts?${query}`, { credentials: "include" })
  const body = (await response.json().catch(() => null)) as (Report & { message?: string }) | null
  if (!response.ok || !body) throw new Error(body?.message ?? `Request failed (${response.status})`)
  return body
}

/** Everyone who gave the shop an email address, and whether they are a customer yet. */
const ShopContactsPage = () => {
  const [status, setStatus] = useState<Status | null>(null)
  const [offset, setOffset] = useState(0)
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    loadContacts(status, offset)
      .then((data) => {
        if (cancelled) return
        setReport(data)
        setError(null)
      })
      .catch((failure: Error) => !cancelled && setError(failure.message))
    return () => {
      cancelled = true
    }
  }, [status, offset])

  const choose = (next: Status | null) => {
    setStatus(next)
    setOffset(0)
  }
  const counts = report?.counts
  const everyone = counts ? STATUSES.reduce((sum, { value }) => sum + counts[value], 0) : 0
  const total = counts ? (status ? counts[status] : everyone) : 0

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Shoppers</Heading>
          <Text size="small" className="text-ui-fg-subtle mt-1 max-w-2xl">
            Everyone who gave the shop an email address, and how far they got. The same status is on their contact in
            Resend, as shop_status.
          </Text>
        </div>
        <Button size="small" variant={status ? "secondary" : "primary"} onClick={() => choose(null)}>
          Everyone{counts ? ` (${everyone})` : ""}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 px-6 py-4 md:grid-cols-4">
        {STATUSES.map(({ value, label, hint }) => (
          <button
            key={value}
            type="button"
            aria-pressed={status === value}
            onClick={() => choose(value)}
            className={`rounded-lg border p-3 text-left ${status === value ? "border-ui-border-interactive" : "border-ui-border-base"}`}
          >
            <Text size="xsmall" className="text-ui-fg-subtle">
              {label}
            </Text>
            <Text size="xlarge" weight="plus">
              {counts ? counts[value] : "…"}
            </Text>
            <Text size="xsmall" className="text-ui-fg-muted">
              {hint}
            </Text>
          </button>
        ))}
      </div>

      <div className="px-6 py-4">
        {error ? (
          <Text className="text-ui-fg-error">{error}</Text>
        ) : !report ? (
          <Text className="text-ui-fg-subtle">Loading…</Text>
        ) : !report.contacts.length ? (
          <Text className="text-ui-fg-subtle">Nobody here yet.</Text>
        ) : (
          <>
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Email</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell>Came from</Table.HeaderCell>
                  <Table.HeaderCell>Country</Table.HeaderCell>
                  <Table.HeaderCell>Orders</Table.HeaderCell>
                  <Table.HeaderCell>Last step</Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {report.contacts.map((contact) => {
                  const step = STATUSES.find(({ value }) => value === contact.status)
                  return (
                    <Table.Row key={contact.id}>
                      <Table.Cell>
                        <a className="text-ui-fg-interactive" href={`mailto:${contact.email}`}>
                          {contact.email}
                        </a>
                      </Table.Cell>
                      <Table.Cell>
                        <Badge size="xsmall" color={step?.color ?? "grey"}>
                          {step?.label ?? contact.status}
                        </Badge>
                      </Table.Cell>
                      <Table.Cell>{SOURCES[contact.source]}</Table.Cell>
                      <Table.Cell>{contact.country ?? "—"}</Table.Cell>
                      <Table.Cell>
                        {contact.orders
                          ? `${contact.orders}${contact.last_order ? ` (last #${contact.last_order})` : ""}`
                          : "—"}
                      </Table.Cell>
                      <Table.Cell>{new Date(contact.last_step_at).toLocaleString()}</Table.Cell>
                    </Table.Row>
                  )
                })}
              </Table.Body>
            </Table>
            {total > report.limit ? (
              <div className="mt-4 flex items-center justify-end gap-2">
                <Text size="small" className="text-ui-fg-subtle">
                  {report.offset + 1}–{report.offset + report.contacts.length} of {total}
                </Text>
                <Button
                  size="small"
                  variant="secondary"
                  disabled={!offset}
                  onClick={() => setOffset(Math.max(0, offset - report.limit))}
                >
                  Previous
                </Button>
                <Button
                  size="small"
                  variant="secondary"
                  disabled={offset + report.limit >= total}
                  onClick={() => setOffset(offset + report.limit)}
                >
                  Next
                </Button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Shoppers", icon: Users })

export default ShopContactsPage
