import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { trackShopContactWorkflow, type ShopContactEvent } from "../workflows/refresh-shop-contact"

/**
 * Keeps "looking / started / ordered / paid" up to date for each shopper, in our database and in Resend
 * (owner request 2026-12-30). Separate from the email subscribers, so neither can hold up the other.
 */
export default async function shopContactHandler({
  event: { name, data },
  container,
}: SubscriberArgs<{ id: string; email?: string }>) {
  const event = (
    name === "newsletter.subscribed" ? { name, email: data.email } : { name, id: data.id }
  ) as ShopContactEvent
  await trackShopContactWorkflow(container).run({
    // The sign-up route is adding this person to Resend right now; the hourly job adds the status after it.
    input: { event, database_only: name === "newsletter.subscribed" },
  })
}

export const config: SubscriberConfig = {
  event: [
    "cart.updated",
    "customer.created",
    "newsletter.subscribed",
    "order.placed",
    "order.canceled",
    "payment.captured",
  ],
}
