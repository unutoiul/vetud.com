import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { updateRegionsWorkflow } from "@medusajs/medusa/core-flows"
import { BLUESNAP_PROVIDER_ID, getBlueSnapSettings } from "../lib/bluesnap-config"

/**
 * Offers BlueSnap card payment in every region whose currency is in BLUESNAP_CURRENCIES, keeping the
 * region's other payment methods. Run: npx medusa exec ./src/scripts/enable-bluesnap.ts
 */
export default async function enableBlueSnap({ container }: ExecArgs) {
  const settings = getBlueSnapSettings()
  if (!settings) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Set BLUESNAP_ENABLED=true and the API keys first.")
  const providers = await container.resolve(Modules.PAYMENT).listPaymentProviders({ id: [BLUESNAP_PROVIDER_ID] })
  if (!providers.some((provider) => provider.id === BLUESNAP_PROVIDER_ID && provider.is_enabled))
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The BlueSnap provider is not loaded. Restart the backend.")

  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "region",
    fields: ["id", "name", "currency_code", "payment_providers.id"],
  })
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const changed: string[] = []
  for (const region of data) {
    if (!settings.currencies.includes(String(region.currency_code).toLowerCase())) continue
    if (!Array.isArray(region.payment_providers)) continue
    const previous = region.payment_providers.map((provider) => provider?.id).filter((id): id is string => !!id)
    if (previous.includes(BLUESNAP_PROVIDER_ID)) continue
    await updateRegionsWorkflow(container).run({
      input: { selector: { id: region.id }, update: { payment_providers: [...previous, BLUESNAP_PROVIDER_ID] } },
    })
    changed.push(region.id)
    logger.info(`BlueSnap card payment added to ${region.name} (${region.currency_code})`)
  }
  logger.info(`BlueSnap: ${changed.length} region(s) updated.`)
}
