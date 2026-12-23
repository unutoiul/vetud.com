import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"

/** PayGate (card and crypto), NMI and BlueSnap, as Admin > Regions listed them. */
const REMOVED = ["pp_paygate_card", "pp_paygate_crypto", "pp_nmi_primary", "pp_bluesnap_card"]

/**
 * Runs once during deploy (owner's request, 2026-12-23): the shop no longer offers PayGate, NMI or
 * BlueSnap, and their code is gone. Removes them from every region's payment methods and keeps the
 * others (Wise, Cash App, MakePay). Past payments stay on their orders; refunds for them are made
 * in each provider's own dashboard.
 */
export default async function removeCardProviders({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: regions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "payment_providers.id"],
    pagination: { take: 1000 },
  })

  let changed = 0
  for (const region of regions) {
    const providers = (region.payment_providers ?? []).flatMap((provider) => (provider?.id ? [provider.id] : []))
    if (!providers.some((id) => REMOVED.includes(id))) continue
    await updateRegionsWorkflow(container).run({
      input: {
        selector: { id: region.id },
        update: { payment_providers: providers.filter((id) => !REMOVED.includes(id)) },
      },
    })
    changed++
  }
  logger.info(`PayGate, NMI, BlueSnap: removed from ${changed} of ${regions.length} regions.`)
}
