import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { PAYMENT_RECEIPT_MODULE } from "../modules/payment-receipt"

/**
 * Deletes, for good, the orders the owner placed while testing (owner, 2026-12-23: "remove all order
 * from medusa of lucas franco or unutoiu lucian, delete them completely"): orders whose email is the
 * owner's own, or whose shipping, billing or customer name is Lucas Franco or Unutoiu (Lucian).
 * With them go their payments, shipments, stock reservations and Wise receipts. Nothing else is
 * touched: not customers, carts or products. Logs only order numbers and dates.
 * Run: npx medusa exec ./src/scripts/remove-owner-test-orders.ts  (DRY_RUN=true only lists them)
 */
const OWNER_EMAILS = new Set(["unutoiul@yahoo.com"])

type Named = { first_name?: string | null; last_name?: string | null } | null | undefined

function ownerName(person: Named) {
  if (!person) return false
  const name = `${person.first_name ?? ""} ${person.last_name ?? ""}`.toLowerCase()
  return /\blucas\b/.test(name) && /\bfranco\b/.test(name) ? true : /\bunutoiu\b/.test(name)
}

type OrderRow = {
  id: string
  display_id?: number | null
  email?: string | null
  created_at?: unknown
  shipping_address?: Named
  billing_address?: Named
  customer?: Named
}

export default async function removeOwnerTestOrders(args: ExecArgs) {
  await removeOrders(
    args,
    "Owner test orders",
    (order) =>
      OWNER_EMAILS.has(
        String(order.email ?? "")
          .trim()
          .toLowerCase(),
      ) ||
      ownerName(order.shipping_address) ||
      ownerName(order.billing_address) ||
      ownerName(order.customer),
  )
}

/** Deletes, for good, the orders `pick` chooses, with everything attached to them (see above). */
export async function removeOrders({ container }: ExecArgs, label: string, pick: (order: OrderRow) => boolean) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "email",
      "created_at",
      "shipping_address.first_name",
      "shipping_address.last_name",
      "billing_address.first_name",
      "billing_address.last_name",
      "customer.first_name",
      "customer.last_name",
      "items.id",
      "payment_collections.id",
      "fulfillments.id",
      "fulfillments.canceled_at",
    ],
  })
  const orders = data.filter((order) => pick(order as OrderRow))
  const list = orders.map(
    (order) => `#${order.display_id} (${new Date(order.created_at as string).toISOString().slice(0, 10)})`,
  )
  logger.info(`${label}: ${orders.length} of ${data.length}${list.length ? `: ${list.join(", ")}` : ""}`)
  if (!orders.length || process.env.DRY_RUN === "true") return

  const ids = orders.map((order) => order.id)
  const present = <T>(values: (T | null | undefined)[]) => values.filter((value): value is T => value != null)
  const lineItemIds = present(orders.flatMap((order) => (order.items ?? []).map((item) => item?.id)))
  const paymentCollectionIds = present(
    orders.flatMap((order) => (order.payment_collections ?? []).map((collection) => collection?.id)),
  )
  const fulfillments = present(orders.flatMap((order) => order.fulfillments ?? []))

  if (lineItemIds.length) await container.resolve(Modules.INVENTORY).deleteReservationItemsByLineItem(lineItemIds)
  const fulfillment = container.resolve(Modules.FULFILLMENT)
  for (const item of fulfillments) {
    if (!item.canceled_at) await fulfillment.cancelFulfillment(item.id)
    await fulfillment.deleteFulfillment(item.id)
  }
  // Links first (order ↔ payment collection, fulfillment, cart, promotion…), then the records.
  await link.delete({ [Modules.ORDER]: { order_id: ids } })
  if (paymentCollectionIds.length)
    await container.resolve(Modules.PAYMENT).deletePaymentCollections(paymentCollectionIds)
  if (container.hasRegistration(PAYMENT_RECEIPT_MODULE)) {
    const receipts = container.resolve(PAYMENT_RECEIPT_MODULE) as {
      listPaymentReceipts(filters: object, config: object): Promise<{ id: string }[]>
      deletePaymentReceipts(ids: string[]): Promise<void>
    }
    const found = await receipts.listPaymentReceipts({ site: "shop", order_ref: ids }, { select: ["id"] })
    if (found.length) await receipts.deletePaymentReceipts(found.map((receipt) => receipt.id))
  }
  await container.resolve(Modules.ORDER).deleteOrders(ids)
  logger.info(`Deleted ${ids.length} order(s) for good.`)
}
