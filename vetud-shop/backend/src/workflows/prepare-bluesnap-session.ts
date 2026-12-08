import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { blueSnapOpenTo, getBlueSnapSettings } from "../lib/bluesnap-config"
import { isBlueSnapToken } from "../modules/bluesnap/client"
import { BLUESNAP_TOKEN_FIELDS } from "../modules/bluesnap/service"

type Input = { payment_collection_id: string; customer_id?: string; data?: Record<string, unknown> }
const ADDRESS_FIELDS = [
  "first_name",
  "last_name",
  "company",
  "address_1",
  "address_2",
  "city",
  "province",
  "postal_code",
  "country_code",
  "phone",
]

/** The browser may send only the one-time BlueSnap token and a description of the card. */
export function blueSnapCheckoutData(data: Record<string, unknown> = {}) {
  if (
    !data ||
    Array.isArray(data) ||
    typeof data !== "object" ||
    Object.keys(data).some((key) => !BLUESNAP_TOKEN_FIELDS.includes(key))
  ) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Only a secure card token may be submitted.")
  }
  if (Object.keys(data).length) {
    if (
      !isBlueSnapToken(data.pf_token) ||
      !["card", "wallet"].includes(String(data.payment_method)) ||
      Object.entries(data).some(
        ([key, value]) => key !== "pf_token" && (typeof value !== "string" || value.length > 200),
      )
    ) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "A valid card token is required.")
    }
  }
  return { ...data }
}

const prepareBlueSnapSessionStep = createStep("prepare-bluesnap-session", async (input: Input, { container }) => {
  const data = blueSnapCheckoutData(input.data)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: links } = await query.graph({
    entity: "cart_payment_collection",
    fields: [
      "cart.id",
      "cart.email",
      "cart.completed_at",
      "cart.customer_id",
      "cart.customer.has_account",
      "cart.shipping_address.*",
    ],
    filters: { payment_collection_id: input.payment_collection_id },
  })
  const cart = links[0]?.cart
  if (!cart || cart.completed_at || (cart.customer?.has_account && cart.customer_id !== input.customer_id)) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "This checkout is no longer available. Sign in or start a new cart.",
    )
  }
  const settings = getBlueSnapSettings()
  if (!settings || !blueSnapOpenTo(settings, cart.email)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Card payment is not available for this checkout.")
  }
  const address = cart.shipping_address as Record<string, unknown> | null
  if (!address?.address_1 || !address.first_name || !address.last_name || !address.city || !address.country_code) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Complete the delivery address before paying by card.")
  }
  // The card's billing details are the delivery address the shopper entered at checkout.
  const billing: Record<string, unknown> = { email: cart.email }
  for (const field of ADDRESS_FIELDS) {
    if (typeof address[field] === "string") billing[field] = address[field]
  }
  return new StepResponse({ ...data, billing })
})

export const prepareBlueSnapSessionWorkflow = createWorkflow("prepare-bluesnap-session", (input: Input) => {
  return new WorkflowResponse(prepareBlueSnapSessionStep(input))
})
