import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { exactIlike } from "../lib/checkout-email"
import {
  ordersPlacedHere,
  PAST_ORDER_FIELDS,
  PAST_ORDERS_READ,
  pastAddresses,
  type PastOrderRow,
  type PlacedOrder,
} from "../lib/past-addresses"
import { SIGN_IN_PROVIDER } from "../lib/sign-in-code"

type PlacedHereInput = { email: string; orders: PlacedOrder[] }

/** Read-only: the addresses of guest orders this browser placed with this email. */
const findPlacedHereAddressesStep = createStep(
  "find-placed-here-addresses",
  async (input: PlacedHereInput, { container }) => {
    const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "order",
      fields: PAST_ORDER_FIELDS,
      filters: { id: input.orders.map((order) => order.order_id), is_draft_order: false },
    })
    return new StepResponse(pastAddresses(ordersPlacedHere(data as PastOrderRow[], input.orders, input.email)))
  },
)

export const findPlacedHereAddressesWorkflow = createWorkflow(
  "find-placed-here-addresses",
  function (input: PlacedHereInput) {
    return new WorkflowResponse(findPlacedHereAddressesStep(input))
  },
)

/** Both come from the request's authentication, never from the request itself. */
type MemberInput = { customer_id: string; auth_identity_id: string }

/**
 * Read-only: the addresses of a signed-in shopper's orders. Orders placed without signing in count
 * too, but only for the email the sign-in code was sent to, not whatever email the account says.
 */
const findMemberPastAddressesStep = createStep(
  "find-member-past-addresses",
  async (input: MemberInput, { container }) => {
    const logins = await container
      .resolve(Modules.AUTH)
      .listProviderIdentities({ auth_identity_id: input.auth_identity_id, provider: SIGN_IN_PROVIDER })
    const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "order",
      fields: PAST_ORDER_FIELDS,
      filters: {
        is_draft_order: false,
        $or: [
          { customer_id: input.customer_id },
          ...logins.map((login) => ({ email: { $ilike: exactIlike(login.entity_id) } })),
        ],
      },
      pagination: { take: PAST_ORDERS_READ, order: { created_at: "DESC" } },
    })
    return new StepResponse(pastAddresses(data as PastOrderRow[]))
  },
)

export const findMemberPastAddressesWorkflow = createWorkflow(
  "find-member-past-addresses",
  function (input: MemberInput) {
    return new WorkflowResponse(findMemberPastAddressesStep(input))
  },
)
