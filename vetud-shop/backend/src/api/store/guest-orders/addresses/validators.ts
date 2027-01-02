import { z } from "@medusajs/framework/zod"

export const StorePlacedHereAddressesSchema = z.object({
  email: z.string().trim().email().max(254),
  orders: z
    .array(z.object({ order_id: z.string().startsWith("order_").max(64), cart_id: z.string().startsWith("cart_").max(64) }))
    .min(1)
    .max(5),
})

export type StorePlacedHereAddressesBody = z.infer<typeof StorePlacedHereAddressesSchema>
