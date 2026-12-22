import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { ambossAllowedFor, getAmbossConfig } from "../../../../../lib/amboss-config"

/**
 * Whether this checkout may pay with Amboss: everyone when live, only AMBOSS_TEST_EMAILS checkouts in
 * sandbox (the list itself stays private). requireCartOwner runs first.
 */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  res.setHeader("Cache-Control", "no-store")
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: ["id", "email", "shipping_address.country_code"],
    filters: { id: req.params.id },
  })
  if (!data[0]) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This checkout is no longer available.")
  // US deliveries only (Cash App is a US app); checkout asks again when the address changes.
  res.json({
    enabled: ambossAllowedFor(getAmbossConfig(), data[0].email, data[0].shipping_address?.country_code),
  })
}
