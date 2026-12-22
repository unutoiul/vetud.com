import { ApiError, ConfigError, NetworkError, Payments } from "@ambosstech/payments"
import type { Logger } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { getAmbossConfig, type AmbossConfig } from "./amboss-config"

/** A wallet's asset with Amboss's USD price for one whole unit of it (e.g. one BTC). */
export type AmbossPricedAsset = { id: string; symbol: string; precision: number; usd: string | null }

const WALLET_PRICE = `query GetWalletPrice($id: String!) {
  payment { wallet { find_one(id: $id) { id asset { id symbol precision prices { usd } } } } }
}`

/** The SDK's client, plus the one read it lacks: the wallet asset's USD price, to price a BTC invoice. */
export class AmbossPayments extends Payments {
  async walletPrice(walletId: string): Promise<AmbossPricedAsset> {
    // The same service key and transport as the SDK's own wallet calls (gqlRequest wants a Bearer key).
    this.requireServiceApiKey("payments.wallets")
    let data: {
      payment: {
        wallet: {
          find_one: {
            id: string
            asset: { id: string; symbol: string; precision: number; prices?: { usd?: string | null } | null }
          }
        }
      }
    }
    try {
      data = await this.graphqlClient.request({ document: WALLET_PRICE, variables: { id: walletId } })
    } catch (error) {
      throw AmbossPayments.translateError(error)
    }
    const wallet = data.payment.wallet.find_one
    if (wallet.id !== walletId)
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Amboss returned a different wallet.")
    const { id, symbol, precision, prices } = wallet.asset
    return { id, symbol, precision, usd: prices?.usd ?? null }
  }
}

/**
 * A client for these settings. Tests pass their own fetch to stub the network; the server uses
 * the shared clients from ambossClient() and beslimnowAmbossClient().
 */
export function createAmbossClient(config: Pick<AmbossConfig, "apiKey" | "webhookSecret">, fetchImpl?: typeof fetch) {
  return new AmbossPayments({
    serviceApiKey: config.apiKey,
    webhookSecret: config.webhookSecret,
    timeoutMs: 30_000,
    ...(fetchImpl ? { fetch: fetchImpl } : {}),
  })
}

let shared: AmbossPayments | undefined
let beslimnow: AmbossPayments | undefined

/** The shop's Amboss client, built on first use from the environment. It also verifies webhooks. */
export function ambossClient() {
  shared ??= createAmbossClient(getAmbossConfig())
  return shared
}

/** BeSlimNow's client: its own key (AMBOSS_BESLIMNOW_API_KEY), or the shop's when it has none. */
export function beslimnowAmbossClient() {
  const config = getAmbossConfig()
  if (config.beslimnowApiKey === config.apiKey) return ambossClient()
  beslimnow ??= createAmbossClient({ apiKey: config.beslimnowApiKey, webhookSecret: config.webhookSecret })
  return beslimnow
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
