import { ApiError, ConfigError, NetworkError, Payments } from "@ambosstech/payments"
import type { Logger } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { getAmbossConfig, type AmbossConfig } from "./amboss-config"

/**
 * A client for these settings. Tests pass their own fetch to stub the network; the server uses
 * the one shared client from ambossClient().
 */
export function createAmbossClient(config: Pick<AmbossConfig, "apiKey" | "webhookSecret">, fetchImpl?: typeof fetch) {
  return new Payments({
    serviceApiKey: config.apiKey,
    webhookSecret: config.webhookSecret,
    timeoutMs: 30_000,
    ...(fetchImpl ? { fetch: fetchImpl } : {}),
  })
}

let shared: Payments | undefined

/** The one Amboss client the server uses, built on first use from the environment. */
export function ambossClient() {
  shared ??= createAmbossClient(getAmbossConfig())
  return shared
}

/**
 * Runs one Amboss API call and turns the SDK's typed errors into shop errors. Only the error class,
 * HTTP status and GraphQL code are logged, never request or response bodies.
 */
export async function ambossRequest<T>(label: string, work: () => Promise<T>, logger?: Logger): Promise<T> {
  try {
    return await work()
  } catch (error) {
    if (error instanceof ApiError) {
      const code = error.graphqlErrors[0]?.extensions?.code
      logger?.warn(`Amboss ${label} failed status=${error.status} code=${typeof code === "string" ? code : "none"}`)
      if (code === "NOT_FOUND" || error.status === 404)
        throw new MedusaError(MedusaError.Types.NOT_FOUND, "The Amboss payment could not be found.")
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Amboss could not prepare this payment. Try again in a moment or choose another payment method.",
      )
    }
    if (error instanceof NetworkError) {
      logger?.warn(`Amboss ${label} failed: network`)
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Amboss could not be reached. Try again in a moment.")
    }
    if (error instanceof ConfigError) {
      logger?.error(`Amboss ${label} failed: configuration`)
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Amboss payments are not set up correctly.")
    }
    throw error
  }
}
