import type { Context } from "@medusajs/framework/types"
import { InjectManager, MedusaContext, MedusaService } from "@medusajs/framework/utils"
import type { EntityManager } from "@medusajs/framework/mikro-orm/knex"
import BeslimnowOrder from "./models/beslimnow-order"
import BeslimnowSubscriber from "./models/beslimnow-subscriber"

export const BESLIMNOW_PAYMENT_STATUSES = [
  "created",
  "pending",
  "paid",
  "failed",
  "expired",
  "canceled",
  "refunded",
] as const

export type BeslimnowPayment = {
  provider: string
  /** The provider's ID of this payment. */
  id: string
  /** 1 for the buyer's first try, 2 for the next… */
  attempt: number
  status: (typeof BESLIMNOW_PAYMENT_STATUSES)[number]
}

class BeslimnowModuleService extends MedusaService({ BeslimnowOrder, BeslimnowSubscriber }) {
  /**
   * Writes a payment's latest status on its order, in one SQL statement each, so the same news
   * arriving twice at once (a webhook and the buyer's page) counts once. Returns true only for the
   * call that turned the order into a paid one.
   *
   * Once paid, only a refund of that same payment changes anything: a late "failed" of another try
   * never undoes it. An order cancelled or shipped by hand keeps its status, with the payment noted.
   */
  @InjectManager()
  async recordOrderPayment(
    orderNumber: string,
    payment: BeslimnowPayment,
    @MedusaContext() sharedContext: Context<EntityManager> = {},
  ): Promise<boolean> {
    const manager = sharedContext.manager as EntityManager
    const { provider, id, attempt, status } = payment

    if (status === "paid") {
      const rows = await manager.execute(
        `update "beslimnow_orders"
            set "status" = case when "status" = 'awaiting_payment' then 'paid' else "status" end,
                "payment_provider" = ?, "payment_id" = ?, "payment_status" = 'paid',
                "payment_attempts" = greatest("payment_attempts", ?), "paid_at" = now(), "updated_at" = now()
          where "order_number" = ? and "deleted_at" is null and "paid_at" is null
          returning "id"`,
        [provider, id, attempt, orderNumber],
      )
      return rows.length > 0
    }

    if (status === "refunded") {
      await manager.execute(
        `update "beslimnow_orders" set "payment_status" = 'refunded', "updated_at" = now()
          where "order_number" = ? and "deleted_at" is null and "payment_id" = ?`,
        [orderNumber, id],
      )
      return false
    }

    await manager.execute(
      `update "beslimnow_orders"
          set "payment_provider" = ?, "payment_id" = ?, "payment_status" = ?, "payment_attempts" = ?,
              "updated_at" = now()
        where "order_number" = ? and "deleted_at" is null and "paid_at" is null and "payment_attempts" <= ?`,
      [provider, id, status, attempt, orderNumber, attempt],
    )
    return false
  }
}

export default BeslimnowModuleService
