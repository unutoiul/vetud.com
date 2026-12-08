import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { blueSnapOpenTo, getBlueSnapSettings } from "../../../../../lib/bluesnap-config"
import { BlueSnapClient } from "../../../../../modules/bluesnap/client"

/**
 * A one-time BlueSnap token for this cart's card form (or its Apple Pay / Google Pay button). Card
 * numbers go from the shopper's browser straight to BlueSnap; this server only ever sees the token.
 * Only for an open cart in a currency BlueSnap is set up for; requireCartOwner runs first.
 */
export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  res.setHeader("Cache-Control", "no-store")
  const settings = getBlueSnapSettings()
  if (!settings) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Card payment is not available.")
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: ["id", "currency_code", "completed_at", "email"],
    filters: { id: req.params.id },
  })
  const cart = data[0]
  if (!cart || cart.completed_at)
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "This checkout is no longer available.")
  if (!blueSnapOpenTo(settings, cart.email))
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Card payment is not available.")
  if (!settings.currencies.includes(String(cart.currency_code).toLowerCase()))
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Card payment isn't available in this currency.")
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)
  const client = new BlueSnapClient(settings.username, settings.password, settings.sandbox, logger)
  res.json({ token: await client.createPaymentFieldsToken() })
}
