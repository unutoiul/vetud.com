import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { addToCartWorkflow } from "@medusajs/medusa/core-flows"
import { refetchCart } from "@medusajs/medusa/api/store/carts/helpers"
import type { StoreAddKitBody } from "./validators"

/**
 * Puts a whole "Build your own kit" selection in the cart in one go: all of it, or nothing when an
 * item can't be sold. Medusa's own route takes one product per request, about a second each. Prices
 * and the kit discount are worked out by Medusa, as for any other cart line.
 */
export async function POST(req: AuthenticatedMedusaRequest<StoreAddKitBody>, res: MedusaResponse) {
  await addToCartWorkflow(req.scope).run({
    input: { cart_id: req.params.id, items: req.validatedBody.items },
  })
  res.setHeader("Cache-Control", "private, no-store")
  res.json({ cart: await refetchCart(req.params.id, req.scope, req.queryConfig.fields) })
}
