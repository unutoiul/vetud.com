import { MedusaError } from "@medusajs/framework/utils"
import { BLUESNAP_PROVIDER_ID } from "./bluesnap-config"

type Cart = {
  completed_at?: unknown
  total?: unknown
  currency_code: string
  email?: string | null
  shipping_address?: Record<string, unknown> | null
  payment_collection?: {
    payment_sessions?:
      | {
          id: string
          provider_id: string
          amount: unknown
          currency_code: string
          data?: Record<string, unknown> | null
        }[]
      | null
  } | null
}

const cents = (value: unknown) => Math.round(Number(value) * 100)

/**
 * Runs on the locked cart before the order is created: the card is charged only for the cart the
 * shopper reviewed. The provider still checks the state's signature when it charges.
 */
export function validateBlueSnapCart(cart: Cart) {
  if (cart.completed_at) return
  const session = cart.payment_collection?.payment_sessions?.find((item) => item.provider_id === BLUESNAP_PROVIDER_ID)
  if (!session) return
  const fail = () => {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Your order details changed. Review your order and enter your card details again.",
    )
  }
  let state: Record<string, unknown>
  try {
    state = JSON.parse(String(session.data?.bluesnap_state))
  } catch {
    return fail()
  }
  if (
    !state ||
    state.phase !== "session" ||
    state.session_id !== session.id ||
    session.currency_code !== cart.currency_code ||
    state.currency_code !== cart.currency_code ||
    cents(session.amount) !== cents(cart.total) ||
    cents(state.amount) !== cents(cart.total)
  ) {
    return fail()
  }
  const billing = state.billing as Record<string, unknown> | undefined
  if (!billing || billing.email !== cart.email) return fail()
  for (const key of [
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
  ]) {
    if ((billing[key] ?? "") !== (cart.shipping_address?.[key] ?? "")) return fail()
  }
}
