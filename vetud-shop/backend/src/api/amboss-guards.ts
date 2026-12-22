import { WebhookVerificationError } from "@ambosstech/payments"
import type { MedusaNextFunction, MedusaRequest, MedusaResponse, MiddlewareRoute } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { ambossClient } from "../lib/amboss-client"
import { AMBOSS_WEBHOOK_PROVIDER, getAmbossConfig } from "../lib/amboss-config"
import { AMBOSS_WEBHOOK_TOLERANCE_SECONDS, verifyAmbossWebhook } from "../lib/amboss-webhook"
import { guardAmbossFulfillmentWorkflow } from "../workflows/amboss"
import { forwardBeslimnowEventWorkflow, isBeslimnowEvent } from "../workflows/beslimnow-amboss"

/**
 * Verifies an Amboss webhook over the raw request body before Medusa's route queues it and answers
 * 200. A bad signature gets 401 (Amboss doesn't retry 4xx); only the reason code is logged.
 *
 * A webhook for a BeSlimNow invoice is answered here instead: it is passed on to that site, and a
 * failure answers 5xx so Amboss sends it again. The shop's queue never sees it.
 */
export async function ambossWebhookGuard(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  try {
    if (!getAmbossConfig().enabled) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Amboss payments are off.")
    const event = verifyAmbossWebhook(
      { provider: AMBOSS_WEBHOOK_PROVIDER, payload: { rawData: req.rawBody, headers: req.headers } },
      ambossClient(),
      AMBOSS_WEBHOOK_TOLERANCE_SECONDS,
    )
    if (event && isBeslimnowEvent(event)) {
      await forwardBeslimnowEventWorkflow(req.scope).run({ input: { event } })
      res.status(200).json({ received: true })
      return
    }
    next()
  } catch (error) {
    if (error instanceof WebhookVerificationError) {
      req.scope.resolve(ContainerRegistrationKeys.LOGGER).warn(`Amboss webhook rejected code=${error.code}`)
      return next(new MedusaError(MedusaError.Types.UNAUTHORIZED, "Invalid Amboss webhook signature."))
    }
    next(error)
  }
}

async function fulfillmentGuard(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  try {
    await guardAmbossFulfillmentWorkflow(req.scope).run({ input: { order_id: req.params.id } })
    next()
  } catch (error) {
    next(error)
  }
}

export const ambossGuardRoutes: MiddlewareRoute[] = [
  {
    matcher: `/hooks/payment/${AMBOSS_WEBHOOK_PROVIDER}`,
    method: ["POST"],
    bodyParser: { preserveRawBody: true },
    middlewares: [ambossWebhookGuard],
  },
  { matcher: "/admin/orders/:id/fulfillments", method: ["POST"], middlewares: [fulfillmentGuard] },
  {
    matcher: "/admin/orders/:id/fulfillments/:fulfillment_id/shipments",
    method: ["POST"],
    middlewares: [fulfillmentGuard],
  },
]
