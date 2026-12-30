import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendShopPicks } from "../lib/shop-picks"
import { BOOK_CONTACT_MODULE } from "../modules/book-contact"
import type BookContactModuleService from "../modules/book-contact/service"

const MINUTE = 60 * 1000
/** Leaves the sign-up itself time to send it, so the two never send at the same moment. */
const RETRY_AFTER_MS = 2 * MINUTE
/** A send that keeps failing (a mistyped address, say) is given up after two days. */
const GIVE_UP_AFTER_MS = 48 * 60 * MINUTE
/** Resend allows 10 requests a second; each person takes up to four, and other emails need room too. */
const PAUSE_MS = 500

let running = false

/**
 * The safety net for the shop's email (lib/shop-picks.ts). It goes out as soon as someone signs up for the
 * book, together with the book's email (owner request 2026-12-30); this sends it to anyone for whom that
 * failed, for example because Resend was down or the server restarted.
 */
export default async function retryShopPicks(container: MedusaContainer) {
  if (running || !process.env.RESEND_API_KEY) return
  running = true
  try {
    const service = container.resolve<BookContactModuleService>(BOOK_CONTACT_MODULE)
    const now = Date.now()
    const people = await service.listBookContacts(
      {
        shop_email_agreed_at: { $gte: new Date(now - GIVE_UP_AFTER_MS), $lte: new Date(now - RETRY_AFTER_MS) },
        shop_email_sent_at: null,
        shop_email_stopped_at: null,
      },
      { select: ["email"], order: { shop_email_agreed_at: "ASC" }, take: 200 },
    )
    let sent = 0
    for (const { email } of people) {
      if (await sendShopPicks(container, email)) sent += 1
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS))
    }
    if (people.length)
      container
        .resolve(ContainerRegistrationKeys.LOGGER)
        .info(`Shop email: sent to ${sent} of ${people.length} who hadn't got it when they signed up`)
  } finally {
    running = false
  }
}

export const config = {
  name: "send-shop-picks",
  schedule: "*/5 * * * *",
}
