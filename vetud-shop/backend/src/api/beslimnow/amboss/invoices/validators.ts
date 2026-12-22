import { z } from "@medusajs/framework/zod"

/** One try at paying a BeSlimNow order. The amount is read from the saved order, never sent. */
export const BeslimnowInvoiceSchema = z.object({
  order_number: z.string().regex(/^VP-\d{6}-[A-Z0-9]{4}$/),
  attempt: z.number().int().min(1).max(1000),
  return_url: z.url().max(500),
})

export type BeslimnowInvoiceBody = z.infer<typeof BeslimnowInvoiceSchema>
