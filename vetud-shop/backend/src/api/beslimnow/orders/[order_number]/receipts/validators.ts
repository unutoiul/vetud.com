import { z } from "@medusajs/framework/zod"

/** A receipt from the BeSlimNow order page, base64 (8 MB of file is about 11 MB of base64). */
export const BeslimnowReceiptSchema = z.object({
  file_name: z.string().trim().min(1).max(200),
  data: z.string().min(1).max(11_500_000),
})
export type BeslimnowReceiptBody = z.infer<typeof BeslimnowReceiptSchema>
