import { z } from "@medusajs/framework/zod"
import { BESLIMNOW_PAYMENT_STATUSES } from "../../../../modules/beslimnow/service"

/** What the BeSlimNow site may change on an order it saved: nothing about the goods, the price or the buyer. */
export const BeslimnowOrderUpdateSchema = z
  .object({
    confirmation_sent: z.boolean().optional(),
    payment: z
      .object({
        provider: z.string().trim().min(1).max(40),
        id: z.string().trim().min(1).max(100),
        attempt: z.number().int().min(1).max(1000),
        status: z.enum(BESLIMNOW_PAYMENT_STATUSES),
      })
      .optional(),
  })
  .refine((body) => body.confirmation_sent !== undefined || body.payment, "Nothing to update.")

export type BeslimnowOrderUpdateBody = z.infer<typeof BeslimnowOrderUpdateSchema>
