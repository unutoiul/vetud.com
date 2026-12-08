import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { BLUESNAP_PROVIDER_ID } from "../lib/bluesnap-config"

type Amount = { amount?: unknown } | null
type Payment = { provider_id?: string; captures?: Amount[] | null; refunds?: Amount[] | null } | null

const total = (rows?: Amount[] | null) => (rows ?? []).reduce((sum, row) => sum + Number(row?.amount ?? 0), 0)

/** True when a BlueSnap card payment was captured and not fully refunded. */
export function hasUnrefundedBlueSnapCapture(payments: Payment[]) {
  return payments.some(
    (payment) =>
      payment?.provider_id === BLUESNAP_PROVIDER_ID && total(payment.captures) - total(payment.refunds) > 0.004,
  )
}

/**
 * Admin > Cancel order refunds captured payments, but Medusa only logs a refund that BlueSnap refuses
 * and cancels the order anyway, and the customer is emailed that a refund is on its way. For a
 * captured BlueSnap payment the refund is done first (Payments > Refund), where a refusal is shown.
 */
export async function refundBlueSnapBeforeCancel(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  try {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "order",
      fields: [
        "payment_collections.payments.provider_id",
        "payment_collections.payments.captures.amount",
        "payment_collections.payments.refunds.amount",
      ],
      filters: { id: req.params.id },
    })
    const payments = (data[0]?.payment_collections ?? []).flatMap((collection) => collection?.payments ?? [])
    if (hasUnrefundedBlueSnapCapture(payments as Payment[])) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "This order's BlueSnap card payment has been captured. Refund it first (Payments > Refund), then cancel the order once the refund succeeds.",
      )
    }
    next()
  } catch (error) {
    next(error)
  }
}
