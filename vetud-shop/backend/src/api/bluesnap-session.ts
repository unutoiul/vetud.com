import type { AuthenticatedMedusaRequest, MedusaNextFunction, MedusaResponse } from "@medusajs/framework/http"
import { BLUESNAP_PROVIDER_ID } from "../lib/bluesnap-config"
import { prepareBlueSnapSessionWorkflow } from "../workflows/prepare-bluesnap-session"

/** Adds the cart's billing details to a BlueSnap session; the browser only sends the card token. */
export async function prepareBlueSnapSession(
  req: AuthenticatedMedusaRequest<{ provider_id: string; data?: Record<string, unknown> }>,
  _res: MedusaResponse,
  next: MedusaNextFunction,
) {
  if (req.body.provider_id !== BLUESNAP_PROVIDER_ID) return next()
  try {
    const { result } = await prepareBlueSnapSessionWorkflow(req.scope).run({
      input: {
        payment_collection_id: req.params.id,
        customer_id: req.auth_context?.actor_id,
        data: req.body.data,
      },
    })
    req.body.data = result
    req.validatedBody = req.body
    next()
  } catch (error) {
    next(error)
  }
}
