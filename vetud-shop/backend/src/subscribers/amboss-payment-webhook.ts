import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { PaymentWebhookEvents } from "@medusajs/framework/utils"
import { AMBOSS_WEBHOOK_PROVIDER } from "../lib/amboss-config"
import type { AmbossWebhookInput } from "../lib/amboss-webhook"
import { reconcileAmbossWorkflow } from "../workflows/amboss"

/** The queued half of the Amboss webhook: the route already answered 200 after verifying it. */
export default async function ambossPaymentWebhookHandler({ event, container }: SubscriberArgs<AmbossWebhookInput>) {
  if (event.data?.provider !== AMBOSS_WEBHOOK_PROVIDER) return
  await reconcileAmbossWorkflow(container).run({ input: event.data })
}

export const config: SubscriberConfig = {
  event: PaymentWebhookEvents.WebhookReceived,
  context: { subscriberId: "amboss-payment-webhook" },
}
