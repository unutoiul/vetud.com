import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { BESLIMNOW_MODULE } from "../../../../modules/beslimnow"
import type BeslimnowModuleService from "../../../../modules/beslimnow/service"
import { updateBeslimnowOrderWorkflow } from "../../../../workflows/beslimnow"
import type { BeslimnowOrderUpdateBody } from "./validators"

/**
 * One order for the BeSlimNow site's payment page and its payment emails (server to server; see
 * ../../guard.ts). The site decides what the buyer may see.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<BeslimnowModuleService>(BESLIMNOW_MODULE)
  const [order] = await service.listBeslimnowOrders({ order_number: req.params.order_number }, { take: 1 })
  if (!order) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No such order.")
  res.json({ order: { ...order, total: Number(order.total) } })
}

/**
 * Records that the confirmation email went out, or a payment's latest status. `first_paid` is true
 * only for the call that turned the order into a paid one, so the site emails about it once.
 */
export async function POST(req: MedusaRequest<BeslimnowOrderUpdateBody>, res: MedusaResponse) {
  const { result } = await updateBeslimnowOrderWorkflow(req.scope).run({
    input: { order_number: req.params.order_number, ...req.validatedBody },
  })
  res.json(result)
}
