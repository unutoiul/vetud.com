import { z } from "@medusajs/framework/zod"

/** A kit is a handful of products; the limits only keep a broken request from filling the cart. */
export const StoreAddKitSchema = z.object({
  items: z
    .array(z.object({ variant_id: z.string().min(1), quantity: z.number().int().min(1).max(99) }))
    .min(1)
    .max(60),
})

export type StoreAddKitBody = z.infer<typeof StoreAddKitSchema>
