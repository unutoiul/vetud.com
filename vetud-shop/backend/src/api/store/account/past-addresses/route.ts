import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { findMemberPastAddressesWorkflow } from "../../../../workflows/past-addresses"

/**
 * GET /store/account/past-addresses: the delivery addresses of the signed-in shopper's own orders,
 * with those they placed as a guest using the email they signed in with.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { actor_id, auth_identity_id } = req.auth_context
  const { result } = await findMemberPastAddressesWorkflow(req.scope).run({
    input: { customer_id: actor_id, auth_identity_id },
  })
  res.setHeader("Cache-Control", "private, no-store")
  res.json({ addresses: result })
}
