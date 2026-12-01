import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { EMAIL_LIST_MODULE } from "../modules/email-list"
import type EmailListModuleService from "../modules/email-list/service"
import { marketingEnabled, marketingSubscribe, marketingUnsubscribe } from "../lib/marketing"

/** Each contact takes up to two requests per platform; this stays well inside both rate limits. */
const PAUSE_MS = 300
/** Each hourly run looks back a little more than an hour, so nothing falls between two runs. */
const LOOK_BACK_MS = 2 * 60 * 60 * 1000

let fullSyncDone = false
let running = false

const pause = () => new Promise((resolve) => setTimeout(resolve, PAUSE_MS))

/**
 * Keeps the marketing list in Brevo and Klaviyo (lib/marketing.ts) in line with vetud.com's email
 * list. The first run after the server starts copies every subscriber, so people who confirmed
 * before the platforms were connected are there too; Klaviyo records them as an import with their
 * original confirmation date, so "added to list" flows don't fire for them. After that, only those
 * who confirmed or unsubscribed in the last two hours, in case the instant copy failed.
 */
export default async function syncEmailListToMarketing(container: MedusaContainer) {
  if (running || !marketingEnabled()) return
  running = true
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const service = container.resolve<EmailListModuleService>(EMAIL_LIST_MODULE)
    const since = new Date(Date.now() - LOOK_BACK_MS)
    const subscribers = await service.listEmailSubscribers(
      {
        status: ["confirmed", "unsubscribed"],
        ...(fullSyncDone ? { updated_at: { $gte: since } } : {}),
      },
      { select: ["email", "status", "confirmed_at", "consented_at"], take: null },
    )
    let failed = 0
    for (const subscriber of subscribers) {
      const consentedAt = fullSyncDone ? undefined : (subscriber.confirmed_at ?? subscriber.consented_at)
      const failures =
        subscriber.status === "confirmed"
          ? await marketingSubscribe(subscriber.email, { consentedAt: consentedAt ?? undefined })
          : await marketingUnsubscribe(subscriber.email)
      if (failures.length) {
        failed += 1
        for (const failure of failures) logger.warn(`Email list → marketing, ${subscriber.email}: ${failure}`)
      }
      await pause()
    }
    if (!fullSyncDone || subscribers.length) {
      logger.info(
        `Email list → marketing: ${subscribers.length - failed} of ${subscribers.length} synced${fullSyncDone ? "" : " (full sync)"}`,
      )
    }
    if (!failed) fullSyncDone = true
  } finally {
    running = false
  }
}

export const config = {
  name: "sync-email-list-to-marketing",
  schedule: "17 * * * *",
}
