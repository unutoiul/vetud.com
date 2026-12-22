import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"
import { AMBOSS_PROVIDER, getAmbossConfig } from "../lib/amboss-config"

/**
 * Offers Amboss (Cash App or any Lightning wallet, paying Bitcoin) in every region, keeping the
 * region's other payment methods. Any currency works: the order's value is converted to dollars and
 * priced in the wallet's asset per invoice. Run: npx medusa exec ./src/scripts/enable-amboss.ts
 */
export default async function enableAmboss({ container }: ExecArgs) {
  if (!getAmbossConfig().enabled)
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Set AMBOSS_ENABLED=true and the Amboss keys first.")
  const providers = await container.resolve(Modules.PAYMENT).listPaymentProviders({ id: [AMBOSS_PROVIDER] })
  if (!providers.some((provider) => provider.id === AMBOSS_PROVIDER && provider.is_enabled))
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The Amboss provider is not loaded. Restart the backend.")

  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "region",
    fields: ["id", "name", "currency_code", "payment_providers.id"],
  })
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const changed: string[] = []
  for (const region of data) {
    if (!Array.isArray(region.payment_providers)) continue
    const previous = region.payment_providers.map((provider) => provider?.id).filter((id): id is string => !!id)
    if (previous.includes(AMBOSS_PROVIDER)) continue
    await updateRegionsWorkflow(container).run({
      input: { selector: { id: region.id }, update: { payment_providers: [...previous, AMBOSS_PROVIDER] } },
    })
    changed.push(region.id)
    logger.info(`Amboss added to ${region.name} (${region.currency_code})`)
  }
  logger.info(`Amboss: ${changed.length} region(s) updated.`)
}
