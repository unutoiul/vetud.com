import type { EmailTemplate } from "./templates"

/**
 * IDs of the published VETUD shop templates in Resend. Written by vetud-shop/emails/publish.mjs from
 * templates.json: change the emails there, not here.
 */
export const RESEND_TEMPLATE_IDS: Partial<Record<EmailTemplate, string>> = {
  "contact-message": "227fbe25-ec98-4bed-817b-f1fca390c2ce",
  "customer-welcome": "14bfde48-4c53-4320-9cd7-432196167742",
  "newsletter-offer": "54185bad-6d06-491d-9d8c-b311e574244d",
  "newsletter-welcome": "08fd4145-a7bb-4e6e-827e-715b844974ab",
  "order-canceled": "8a22fbf7-9577-480b-87e0-af5648387042",
  "order-delivered": "8fa45db3-0073-4e17-b591-3e32fed30cff",
  "order-placed-admin": "c67a539c-3fb1-4302-860d-564e5c92591b",
  "order-placed": "a66f386f-5581-42bc-8f36-b732cbb68081",
  "password-reset": "5c6e4d92-4dda-48c3-84a7-696d8df9bf13",
  "payment-received": "cf3355a8-c944-4114-bbf1-ad8d1ec3c39f",
  "refund-issued": "5bee1584-40ce-4290-8572-25655d8b496a",
  "return-received": "df1b736e-fb51-4e50-95eb-6876bb21c79b",
  "shipment-created": "44f0fc16-6ec1-444a-b3cb-1c241ecf817e",
  "user-invite": "9485eeb0-7a43-42c0-897a-d617c7ea9a3b",
  "guest-checkout-admin": "4b5ac46c-3452-4352-895c-162ecbf491e3",
  "newsletter-signup-admin": "59407405-131d-45e5-ab33-3d3d9f846486",
  "sign-in-code": "aa87267b-f705-44eb-b961-bdd1e559c574",
}
