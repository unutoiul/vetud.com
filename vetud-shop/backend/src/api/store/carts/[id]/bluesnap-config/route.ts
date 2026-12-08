import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { getBlueSnapPublicConfig } from "../../../../../lib/bluesnap-config"

/**
 * Whether this checkout may pay by card: the site-wide answer, except that while BLUESNAP_TEST_EMAILS
 * is set only those checkout emails get it. requireCartOwner runs first.
 */
export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  res.setHeader("Cache-Control", "no-store")
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "cart", fields: ["id", "email"], filters: { id: req.params.id } })
  if (!data[0]) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This checkout is no longer available.")
  res.json(getBlueSnapPublicConfig(process.env, data[0].email))
}
