import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { getBlueSnapSettings } from "../lib/bluesnap-config"
import { BlueSnapClient } from "../modules/bluesnap/client"

/**
 * Registers the storefront's domains for Apple Pay with BlueSnap. First put the file from the
 * Merchant Portal (Integrations > Apple Pay) at the storefront's
 * /.well-known/apple-developer-merchantid-domain-association, and check it loads over HTTPS.
 * Run: BLUESNAP_APPLE_PAY_DOMAINS=www.vetudpeptides.com,vetudpeptides.com npx medusa exec ./src/scripts/bluesnap-apple-pay-domains.ts
 */
export default async function registerApplePayDomains({ container }: ExecArgs) {
  const settings = getBlueSnapSettings()
  if (!settings) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Set BLUESNAP_ENABLED=true and the API keys first.")
  const domains = (process.env.BLUESNAP_APPLE_PAY_DOMAINS || "")
    .split(",")
    .map((domain) => domain.trim().toLowerCase())
    .filter(Boolean)
  if (!domains.length || domains.some((domain) => !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(domain)))
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Set BLUESNAP_APPLE_PAY_DOMAINS to host names without https://, e.g. www.vetudpeptides.com",
    )
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  await new BlueSnapClient(settings.username, settings.password, settings.sandbox, logger).onboardApplePayDomains(domains)
  logger.info(`BlueSnap Apple Pay domains registered: ${domains.join(", ")}`)
}
