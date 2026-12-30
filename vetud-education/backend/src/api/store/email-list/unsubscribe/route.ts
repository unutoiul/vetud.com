import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { normalizeEmail } from "../../../../lib/email-list"
import { marketingUnsubscribe } from "../../../../lib/marketing"
import { removeListContact, stopContact } from "../../../../lib/resend-contacts"
import { unsubscribeEmailListWorkflow } from "../../../../workflows/email-list"
import { markShopEmailWorkflow } from "../../../../workflows/shop-picks-email"
import type { StoreUnsubscribeEmailListBody } from "../validators"

export async function POST(req: MedusaRequest<StoreUnsubscribeEmailListBody>, res: MedusaResponse) {
  await unsubscribeEmailListWorkflow(req.scope).run({ input: req.validatedBody })
  const email = normalizeEmail(req.validatedBody.email)
  // People who agreed to the shop's emails on the book form (jobs/send-shop-picks.ts) get none after this.
  const { result: hadShopEmail } = await markShopEmailWorkflow(req.scope).run({ input: { email, event: "stopped" } })
  res.json({ success: true })

  // In Resend that is the contact's own "unsubscribed" switch, because the shop's segment isn't ours to manage.
  if (hadShopEmail)
    stopContact(email).catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : String(error)
      req.scope.resolve(ContainerRegistrationKeys.LOGGER).error(`Resend shop unsubscribe for ${email} failed: ${reason}`)
    })
  // Also out of the Resend email-list segment, so broadcasts stop too. If Resend fails, the hourly sync
  // (jobs/sync-email-list-to-resend.ts) removes them later.
  removeListContact(email).catch((error: unknown) => {
    const reason = error instanceof Error ? error.message : String(error)
    req.scope.resolve(ContainerRegistrationKeys.LOGGER).error(`Resend unsubscribe for ${email} failed: ${reason}`)
  })
  // And out of the marketing list (Brevo / Klaviyo); the hourly marketing sync retries a failure.
  void marketingUnsubscribe(email).then((failures) => {
    for (const failure of failures)
      req.scope.resolve(ContainerRegistrationKeys.LOGGER).warn(`Marketing unsubscribe for ${email}: ${failure}`)
  })
}
