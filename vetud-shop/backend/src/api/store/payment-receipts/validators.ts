import { z } from "@medusajs/framework/zod"

/** Who is asking about an order: the key from its email, its email address, or (in the route) the signed-in member. */
const proof = {
  order_id: z.string().trim().min(1).max(100),
  key: z.string().trim().max(200).optional(),
  email: z.string().trim().max(320).optional(),
}

export const StoreReceiptOrderSchema = z.object(proof)
export type StoreReceiptOrderBody = z.infer<typeof StoreReceiptOrderSchema>

/** 8 MB of file is about 11 MB of base64; readReceiptFile checks the real size and type. */
export const StoreUploadReceiptSchema = z.object({
  ...proof,
  file_name: z.string().trim().min(1).max(200),
  data: z.string().min(1).max(11_500_000),
})
export type StoreUploadReceiptBody = z.infer<typeof StoreUploadReceiptSchema>
