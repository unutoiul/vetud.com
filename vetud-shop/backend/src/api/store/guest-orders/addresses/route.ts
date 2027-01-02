import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { findPlacedHereAddressesWorkflow } from "../../../../workflows/past-addresses"
import type { StorePlacedHereAddressesBody } from "./validators"

/**
 * POST /store/guest-orders/addresses { email, orders: [{ order_id, cart_id }] }: the delivery
 * addresses of guest orders this browser placed with this email, so checkout can fill them in
 * again. The proof is each order's cart id, which only the checkout that placed it knows; an order
 * that doesn't match is left out without saying why. A POST so the ids stay out of addresses and logs.
 */
export async function POST(req: MedusaRequest<StorePlacedHereAddressesBody>, res: MedusaResponse) {
  const { result } = await findPlacedHereAddressesWorkflow(req.scope).run({ input: req.validatedBody })
  res.setHeader("Cache-Control", "private, no-store")
  res.json({ addresses: result })
}
