import type { InferTypeOf, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { exactIlike } from "../lib/checkout-email"
import { CONTACT_SOURCES, saveShopStatus } from "../lib/resend-contacts"
import {
  hasStartedCheckout,
  isShopContact,
  resendState,
  shopContactValues,
  type ContactCart,
  type ContactCustomer,
  type ContactOrder,
} from "../lib/shop-contacts"
import { SHOP_CONTACT_MODULE } from "../modules/shop-contact"
import type ShopContact from "../modules/shop-contact/models/shop-contact"
import type ShopContactModuleService from "../modules/shop-contact/service"

type ShopContactRow = InferTypeOf<typeof ShopContact>

const CART_FIELDS = [
  "id",
  "email",
  "created_at",
  "completed_at",
  "items.id",
  "customer.has_account",
  "shipping_address.address_1",
  "shipping_address.country_code",
  "shipping_methods.id",
  "payment_collection.payment_sessions.id",
]
const ORDER_FIELDS = [
  "id",
  "display_id",
  "status",
  "created_at",
  "shipping_address.country_code",
  "payment_collections.payments.captured_at",
]

/** The events that can move someone a step; each carries only an id (the newsletter's, the address). */
export type ShopContactEvent =
  | { name: "cart.updated" | "customer.created" | "order.placed" | "order.canceled" | "payment.captured"; id: string }
  | { name: "newsletter.subscribed"; email: string }

const contacts = (container: MedusaContainer) => container.resolve<ShopContactModuleService>(SHOP_CONTACT_MODULE)

/** Whose status an event is about, or null when it changes nobody's (most cart updates). */
const findContactEmailStep = createStep(
  "find-contact-email",
  async (event: ShopContactEvent, { container }): Promise<StepResponse<string | null>> => {
    if (event.name === "newsletter.subscribed") return new StepResponse(event.email)
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const filters = { id: event.id }
    if (event.name === "cart.updated") {
      const { data } = await query.graph({ entity: "cart", fields: CART_FIELDS, filters })
      const cart = data[0] as unknown as ContactCart | undefined
      if (!cart?.email || !hasStartedCheckout(cart)) return new StepResponse(null)
      const [known] = await contacts(container).listShopContacts({ email: cart.email.trim().toLowerCase() })
      // Every checkout step updates the cart; once "started" and the country are known there is nothing new.
      const upToDate = known && known.status !== "looking" && (known.country || !cart.shipping_address?.country_code)
      return new StepResponse(upToDate ? null : cart.email)
    }
    if (event.name === "customer.created") {
      const { data } = await query.graph({ entity: "customer", fields: ["email", "has_account"], filters })
      // Guest records are made by the checkout, which reports itself.
      return new StepResponse(data[0]?.has_account ? data[0].email : null)
    }
    if (event.name === "payment.captured") {
      const { data } = await query.graph({
        entity: "payment",
        fields: ["id", "payment_collection.order.email"],
        filters,
      })
      const payment = data[0] as
        { payment_collection?: { order?: { email?: string | null } | null } | null } | undefined
      // A payment captured while the order is being placed has no order yet; order.placed covers it.
      return new StepResponse(payment?.payment_collection?.order?.email ?? null)
    }
    const { data } = await query.graph({ entity: "order", fields: ["id", "email"], filters })
    return new StepResponse(data[0]?.email ?? null)
  },
)

/**
 * Works out the person's status from their carts, orders and payments and saves the one row for their
 * address. Two events for a new address can arrive together, so a clash on the unique email is retried
 * as an update. Nothing to undo: running it again gives the same row.
 */
const refreshShopContactStep = createStep(
  "refresh-shop-contact",
  async (input: { email: string | null }, { container }): Promise<StepResponse<ShopContactRow | null>> => {
    const email = input.email?.trim().toLowerCase()
    if (!email) return new StepResponse(null)
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const service = contacts(container)
    const filters = { email: { $ilike: exactIlike(email) } }
    const [{ data: carts }, { data: orders }, { data: customers }] = await Promise.all([
      query.graph({ entity: "cart", fields: CART_FIELDS, filters }),
      query.graph({ entity: "order", fields: ORDER_FIELDS, filters: { ...filters, is_draft_order: false } }),
      query.graph({ entity: "customer", fields: ["id", "created_at", "has_account", "metadata"], filters }),
    ])
    const facts = {
      carts: carts as unknown as ContactCart[],
      orders: orders as unknown as ContactOrder[],
      customers: customers as unknown as ContactCustomer[],
    }
    const save = async () => {
      const [existing] = await service.listShopContacts({ email })
      if (!existing && !isShopContact(facts)) return null
      const values = shopContactValues(facts, existing)
      return existing
        ? service.updateShopContacts({ id: existing.id, ...values })
        : service.createShopContacts({ email, ...values })
    }
    try {
      return new StepResponse((await save()) as ShopContactRow | null)
    } catch (error) {
      if (!(await service.listShopContacts({ email })).length) throw error
      return new StepResponse((await save()) as ShopContactRow | null)
    }
  },
)

const RESEND_SOURCES = {
  newsletter: CONTACT_SOURCES.shopPopup,
  account: CONTACT_SOURCES.shopAccount,
  checkout: CONTACT_SOURCES.shopCheckout,
} as const

/** Puts the status on the Resend contact. A failure is logged and sent again by the hourly job. */
const sendShopContactToResendStep = createStep(
  "send-shop-contact-to-resend",
  async (input: { contact: ShopContactRow | null; skip?: boolean }, { container }) => {
    const { contact, skip } = input
    if (!contact || skip || contact.resend_state === resendState(contact)) return new StepResponse(false)
    try {
      const sent = await saveShopStatus(contact.email, {
        status: contact.status,
        source: RESEND_SOURCES[contact.source],
        country: contact.country,
      })
      if (sent) await contacts(container).updateShopContacts({ id: contact.id, resend_state: resendState(contact) })
      return new StepResponse(sent)
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      container.resolve(ContainerRegistrationKeys.LOGGER).warn(`Shop contact in Resend: ${reason}`)
      return new StepResponse(false)
    }
  },
)

type RefreshInput = {
  email: string | null
  /** Saves the row only, leaving Resend to the hourly job. */
  database_only?: boolean
}

/** Brings one address up to date in our database and in Resend. */
export const refreshShopContactWorkflow = createWorkflow("refresh-shop-contact", function (input: RefreshInput) {
  const contact = refreshShopContactStep({ email: input.email })
  sendShopContactToResendStep({ contact, skip: input.database_only })
  return new WorkflowResponse(contact)
})

/** The same, for the person an event is about. */
export const trackShopContactWorkflow = createWorkflow(
  "track-shop-contact",
  function (input: { event: ShopContactEvent; database_only?: boolean }) {
    const email = findContactEmailStep(input.event)
    const contact = refreshShopContactStep({ email })
    sendShopContactToResendStep({ contact, skip: input.database_only })
    return new WorkflowResponse(contact)
  },
)
