import type { EmailTemplate } from "./templates"

/**
 * IDs of the published templates in Resend. Written by emails/publish.mjs from emails/templates.json:
 * change the emails there, not here.
 */
export const RESEND_TEMPLATE_IDS: Partial<Record<EmailTemplate, string>> = {
  "order-confirmation": "9c00e747-0bb2-4987-9609-8b6e0f5917af",
  "order-admin": "9ed01ab8-51e5-4d79-a750-89dcf199a0b4",
  "promo-code": "5923228c-33d2-43b5-9bfc-abf7e6ba63a8",
  "subscribe-admin": "8f10f420-5e41-4afe-aa22-6b354c07cbf4",
  "new-client": "14271304-f247-4ab4-bb71-e7ac7d7aa627",
  "order-pay-online": "3453ca5d-68be-4a70-8475-8098581b99a7",
  "payment-received": "b594721b-687d-491f-a1c8-26e0b4de3e70",
  "payment-admin": "d232f3d3-fb49-409f-a175-3ff4601aa713",
}
