import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { resendState } from "../lib/shop-contacts"
import { SHOP_CONTACT_MODULE } from "../modules/shop-contact"
import type ShopContactModuleService from "../modules/shop-contact/service"
import { refreshShopContactWorkflow } from "../workflows/refresh-shop-contact"

/** Resend allows 10 requests a second; each contact takes two, and emails need room too. */
const PAUSE_MS = 400
/** People who moved a step this recently are checked again, in case two events crossed. */
const LOOK_BACK_MS = 2 * 60 * 60 * 1000

let running = false

/**
 * Sends Resend every shop status it doesn't have yet: the ones a failed call missed, new newsletter
 * sign-ups, and everyone the first time (after the backfill in migration-scripts/vetud-contacts-01-backfill).
 */
export default async function syncShopContactsToResend(container: MedusaContainer) {
  if (running || !process.env.RESEND_API_KEY) return
  running = true
  try {
    const service = container.resolve<ShopContactModuleService>(SHOP_CONTACT_MODULE)
    const since = Date.now() - LOOK_BACK_MS
    const all = await service.listShopContacts(
      {},
      { select: ["email", "status", "country", "resend_state", "last_step_at"], take: null },
    )
    const due = all.filter(
      (contact) => contact.resend_state !== resendState(contact) || new Date(contact.last_step_at).getTime() > since,
    )
    for (const contact of due) {
      await refreshShopContactWorkflow(container).run({ input: { email: contact.email } })
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
    }
    if (due.length) {
      container.resolve(ContainerRegistrationKeys.LOGGER).info(`Shop contacts → Resend: ${due.length} checked`)
    }
  } finally {
    running = false
  }
}

export const config = {
  name: "sync-shop-contacts-to-resend",
  schedule: "37 * * * *",
}
