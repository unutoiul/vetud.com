import type { PaymentEvent, Payments } from "@ambosstech/payments"
import { MedusaError } from "@medusajs/framework/utils"
import { AMBOSS_WEBHOOK_PROVIDER } from "./amboss-config"

/** What Medusa's /hooks/payment/:provider route queues, raw body included. */
export type AmbossWebhookInput = {
  provider: string
  payload: {
    rawData: unknown
    headers: Record<string, unknown>
    data?: unknown
  }
}

/** At the HTTP edge: a signed delivery more than five minutes old is refused. */
export const AMBOSS_WEBHOOK_TOLERANCE_SECONDS = 300
/**
 * In the event queue: the edge already checked freshness. This second check proves the queued bytes
 * are the ones that were verified, and allows for the queue's delay and retries.
 */
export const AMBOSS_QUEUED_TOLERANCE_SECONDS = 24 * 60 * 60

function rawBody(value: unknown): Buffer {
  if (typeof value === "string" && value.length) return Buffer.from(value, "utf8")
  if (Buffer.isBuffer(value) && value.length) return value
  // Redis event serialization uses Node's Buffer JSON representation.
  const serialized = value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {}
  if (
    serialized.type === "Buffer" &&
    Array.isArray(serialized.data) &&
    serialized.data.length &&
    serialized.data.every((byte) => Number.isInteger(byte) && byte >= 0 && byte <= 255)
  ) {
    return Buffer.from(serialized.data as number[])
  }
  throw new MedusaError(MedusaError.Types.INVALID_DATA, "Amboss webhook requires the original raw request body.")
}

function header(headers: Record<string, unknown> | undefined, name: string) {
  const values = Object.entries(headers ?? {}).filter(([key]) => key.toLowerCase() === name)
  return values.length === 1 && typeof values[0][1] === "string" ? values[0][1] : ""
}

/**
 * Verifies the signature over the raw request bytes, then returns the event parsed from those same
 * bytes (never the parsed body Medusa also queues). Throws WebhookVerificationError when the
 * signature, timestamp or body is wrong; returns null for another provider's webhook.
 */
export function verifyAmbossWebhook(
  input: AmbossWebhookInput,
  client: Payments,
  toleranceSeconds: number,
): PaymentEvent | null {
  if (input.provider !== AMBOSS_WEBHOOK_PROVIDER) return null
  const event = client.webhooks.verify({
    payload: rawBody(input.payload?.rawData),
    signature: header(input.payload?.headers, "x-webhook-signature"),
    timestamp: header(input.payload?.headers, "x-webhook-timestamp"),
    toleranceSeconds,
  })
  if (
    !event ||
    typeof event.id !== "string" ||
    !event.id ||
    event.id.length > 255 ||
    !event.data ||
    typeof event.data !== "object" ||
    typeof event.data.id !== "string"
  )
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Amboss webhook event is malformed.")
  return event
}
