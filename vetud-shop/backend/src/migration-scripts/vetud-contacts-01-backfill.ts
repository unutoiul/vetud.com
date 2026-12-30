import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { refreshShopContactWorkflow } from "../workflows/refresh-shop-contact"

/**
 * Runs once at deploy (owner, 2026-12-30): fills the new shop_contact table with everyone who already
 * ordered, started checkout, signed up for offers or made an account. Database only; the hourly job
 * then puts each status in Resend. A failure is logged, not thrown, so the deploy still starts.
 */
export default async function backfillShopContacts({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const [orders, carts, customers] = await Promise.all([
      container.resolve(Modules.ORDER).listOrders({}, { select: ["id", "email"], take: null }),
      container.resolve(Modules.CART).listCarts({}, { select: ["id", "email"], take: null }),
      container
        .resolve(Modules.CUSTOMER)
        .listCustomers({}, { select: ["id", "email", "has_account", "metadata"], take: null }),
    ])
    const people = customers.filter((customer) => customer.has_account || customer.metadata?.marketing_consent_at)
    const emails = new Set(
      [...orders, ...carts, ...people].flatMap(({ email }) => (email ? [email.trim().toLowerCase()] : [])),
    )
    for (const email of emails) {
      await refreshShopContactWorkflow(container).run({ input: { email, database_only: true } })
    }
    logger.info(`Shop contacts: ${emails.size} addresses filled in from past carts, orders and sign-ups.`)
  } catch (error) {
    logger.error(`Shop contacts were not filled in: ${(error as Error).message}`)
  }
}
