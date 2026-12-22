import { formatCurrency } from "../../lib/currencies"
import { receiptPageUrl, wiseLinkLabel, wisePayUrl } from "../../lib/payment-receipts"
import { unsubscribeToken } from "../../lib/newsletter"
import { emailSettings } from "../../lib/notifications"
import { RESEND_TEMPLATE_IDS } from "./template-ids"
import {
  guestCheckoutAlert,
  newsletterSignupAlert,
  type GuestCheckoutAlertData,
  type NewsletterSignupAlertData,
} from "./owner-alerts"

/**
 * Every shop email is a published Resend template. Their sources and shared layout are in
 * vetud-shop/emails, and their IDs in template-ids.ts (written by publish.mjs there). This file only
 * turns each notification's data into its template's variables: change wording or layout in
 * vetud-shop/emails, not here.
 */
export const EmailTemplates = {
  ORDER_PLACED: "order-placed",
  /** The order email for Wise / bank transfer: QR code, Pay with Wise, Upload your receipt (2026-12-23). */
  ORDER_PLACED_WISE: "order-placed-wise",
  /** To the owner: a buyer uploaded a payment receipt (shop or BeSlimNow), attached. */
  PAYMENT_RECEIPT_ADMIN: "payment-receipt-admin",
  ORDER_PLACED_ADMIN: "order-placed-admin",
  SHIPMENT_CREATED: "shipment-created",
  CONTACT_MESSAGE: "contact-message",
  PASSWORD_RESET: "password-reset",
  NEWSLETTER_OFFER: "newsletter-offer",
  NEWSLETTER_WELCOME: "newsletter-welcome",
  CUSTOMER_WELCOME: "customer-welcome",
  USER_INVITE: "user-invite",
  PAYMENT_RECEIVED: "payment-received",
  ORDER_CANCELED: "order-canceled",
  REFUND_ISSUED: "refund-issued",
  ORDER_DELIVERED: "order-delivered",
  RETURN_RECEIVED: "return-received",
  NEWSLETTER_SIGNUP_ADMIN: "newsletter-signup-admin",
  GUEST_CHECKOUT_ADMIN: "guest-checkout-admin",
  /** The 6-digit code customers sign in with (there are no customer passwords). */
  SIGN_IN_CODE: "sign-in-code",
} as const

export type EmailTemplate = (typeof EmailTemplates)[keyof typeof EmailTemplates]

type Amount = number | string | null | undefined

type EmailAddress = {
  first_name?: string | null
  last_name?: string | null
  company?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
}

type EmailOrder = {
  id: string
  display_id?: number | string | null
  email?: string | null
  currency_code: string
  item_total?: Amount
  item_subtotal?: Amount
  shipping_total?: Amount
  shipping_subtotal?: Amount
  tax_total?: Amount
  discount_total?: Amount
  total?: Amount
  items?:
    | {
        title?: string | null
        product_title?: string | null
        variant_title?: string | null
        quantity: number | string
        total?: Amount
      }[]
    | null
  shipping_address?: EmailAddress | null
  shipping_methods?: { name?: string | null }[] | null
}

/** Built by notifyReceiptOwnerStep (workflows/steps/payment-receipt.ts). */
type ReceiptAlertData = {
  site: "shop" | "beslimnow"
  order_number: string
  customer_email: string
  total: number
  currency_code: string
  file_name: string
  uploaded_at: string
  admin_url: string
}

type Offer = { code: string; headline: string; description: string | null; discount: string; ends_at: string | null }

// Notification data, as built by the send-* workflows.
type Data = {
  order: EmailOrder
  storefront_url: string
  admin_url: string
  manual_payment: boolean
  payment_summary: string
  payment_instructions: string
  bank_details: string
  admin_payment_action: string
  tracking: { tracking_number?: string | null; tracking_url?: string | null }[]
  name: string
  email: string
  subject: string | null
  order_number: string | null
  message: string
  reset_url: string
  offer: Offer | null
  shop_url: string
  unsubscribe_url: string
  first_name: string | null
  invite_url: string
  expires_at: string | null
  amount: Amount
  paid: boolean
  items: { title: string; quantity: number | string }[]
  refund_amount: Amount
  code: string
  minutes: number
}

/** Values are inserted into the template HTML as-is, so customer input must be escaped. */
function escape(value: string) {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)
}

function money(amount: Amount, currencyCode: string) {
  const value = Number(amount ?? 0)
  return formatCurrency(Number.isFinite(value) ? value : 0, currencyCode)
}

/** Matches the order number shown in Medusa Admin, so payment references are easy to reconcile. */
function orderNumber(order: Pick<EmailOrder, "id" | "display_id">) {
  return order.display_id ? `#${order.display_id}` : order.id
}

function dateTime(value: string) {
  return (
    new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short", timeZone: "UTC" }).format(
      new Date(value),
    ) + " UTC"
  )
}

/** The order summary block shared by the order emails. Multi-line values use line breaks. */
function orderVariables(order: EmailOrder) {
  const currency = order.currency_code
  const shipping = order.shipping_subtotal ?? order.shipping_total
  const totals: [string, string][] = [
    ["Subtotal", money(order.item_subtotal ?? order.item_total, currency)],
    ["Shipping", Number(shipping ?? 0) === 0 ? "Free" : money(shipping, currency)],
  ]
  if (Number(order.discount_total ?? 0) > 0) totals.push(["Discount", money(-Number(order.discount_total), currency)])
  if (Number(order.tax_total ?? 0) > 0) totals.push(["Tax", money(order.tax_total, currency)])
  const address = order.shipping_address
  const shipTo = address
    ? [
        [address.first_name, address.last_name].filter(Boolean).join(" "),
        address.company,
        address.address_1,
        address.address_2,
        [address.postal_code, address.city, address.province].filter(Boolean).join(" "),
        address.country_code?.toUpperCase(),
      ]
        .filter(Boolean)
        .join("\n")
    : ""

  return {
    ORDER_NUMBER: orderNumber(order),
    ITEMS: (order.items ?? [])
      .map((item) => {
        const title = [item.product_title ?? item.title, item.variant_title].filter(Boolean).join(" · ")
        return `${title} × ${item.quantity} · ${money(item.total, currency)}`
      })
      .join("\n"),
    TOTALS_LABELS: totals.map(([label]) => label).join("\n"),
    TOTALS_VALUES: totals.map(([, value]) => value).join("\n"),
    ORDER_TOTAL: money(order.total, currency),
    SHIP_TO: shipTo,
    SHIPPING_METHOD: order.shipping_methods?.[0]?.name ?? "",
  }
}

type Builder = (data: Data) => {
  template?: EmailTemplate
  variables: Record<string, string>
  /** Overrides the template's subject; plain text, never escaped. */
  subject?: string
}

const builders: Record<string, Builder> = {
  [EmailTemplates.NEWSLETTER_SIGNUP_ADMIN]: (data) =>
    newsletterSignupAlert(data as unknown as NewsletterSignupAlertData),
  [EmailTemplates.GUEST_CHECKOUT_ADMIN]: (data) => guestCheckoutAlert(data as unknown as GuestCheckoutAlertData),
  [EmailTemplates.ORDER_PLACED]: (data) => {
    const shared = {
      ...orderVariables(data.order),
      NAME_SUFFIX: data.order.shipping_address?.first_name ? `, ${data.order.shipping_address.first_name}` : "",
      PAYMENT_SUMMARY:
        data.payment_summary ??
        "We have received your order and reserved the stock. It ships as soon as your payment is confirmed.",
      STOREFRONT_URL: data.storefront_url,
    }
    if (data.manual_payment === false)
      return { variables: { ...shared, PAYMENT_DETAILS: "No further payment step is needed by email." } }

    // Wise / bank transfer: pay with the QR code or link, then upload the receipt (owner, 2026-12-23).
    const amount = money(data.order.total, data.order.currency_code)
    const reference = orderNumber(data.order)
    const receiptUrl = receiptPageUrl(data.storefront_url, data.order.id)
    const bank = data.bank_details?.split(" | ").join("\n") ?? ""
    if (RESEND_TEMPLATE_IDS[EmailTemplates.ORDER_PLACED_WISE])
      return {
        template: EmailTemplates.ORDER_PLACED_WISE,
        variables: {
          ...shared,
          AMOUNT_DUE: amount,
          REFERENCE: reference,
          WISE_URL: wisePayUrl(),
          WISE_LINK: wiseLinkLabel(),
          RECEIPT_URL: receiptUrl,
          BANK_DETAILS: bank ? `Or pay by bank transfer:\n${bank}` : "",
        },
      }
    // Until order-placed-wise is published, the same steps as text in the older email.
    return {
      variables: {
        ...shared,
        PAYMENT_DETAILS: [
          `Amount due: ${amount}`,
          `Payment reference: ${reference}`,
          `1. Pay with Wise: ${wisePayUrl()}`,
          "2. Put your order number in the payment reference.",
          `3. Upload your receipt: ${receiptUrl}`,
          bank ? `Or pay by bank transfer:\n${bank}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      },
    }
  },
  [EmailTemplates.PAYMENT_RECEIPT_ADMIN]: (data) => {
    const receipt = data as unknown as ReceiptAlertData
    const site = receipt.site === "beslimnow" ? "BeSlimNow" : "VETUD shop"
    const amount = money(receipt.total, receipt.currency_code)
    const variables = {
      SITE_NAME: site,
      ORDER_NUMBER: receipt.order_number,
      CUSTOMER_EMAIL: receipt.customer_email,
      AMOUNT_DUE: amount,
      FILE_NAME: receipt.file_name,
      UPLOADED_AT: dateTime(receipt.uploaded_at),
      ADMIN_URL: receipt.admin_url,
    }
    if (RESEND_TEMPLATE_IDS[EmailTemplates.PAYMENT_RECEIPT_ADMIN]) return { variables }
    // Until payment-receipt-admin is published, the owner's contact-message email carries it.
    return {
      template: EmailTemplates.CONTACT_MESSAGE,
      subject: `Payment receipt · ${site} order ${receipt.order_number} · ${amount}`,
      variables: {
        SUBJECT: `Payment receipt for order ${receipt.order_number}`,
        NAME: receipt.customer_email,
        SENDER_EMAIL: receipt.customer_email,
        ORDER_REF: ` · Order ${receipt.order_number}`,
        MESSAGE: [
          `${site} order ${receipt.order_number} (${amount}): the buyer uploaded a payment receipt. It's attached.`,
          `Check Wise for ${amount} with ${receipt.order_number} as reference before you ship.`,
          `Open the order: ${receipt.admin_url}`,
        ].join("\n"),
      },
    }
  },
  [EmailTemplates.ORDER_PLACED_ADMIN]: (data) => ({
    variables: {
      ...orderVariables(data.order),
      CUSTOMER_EMAIL: data.order.email ?? "A customer",
      ADMIN_ACTION:
        data.admin_payment_action ?? "Check the selected payment method and confirm payment before shipping.",
      ADMIN_ORDER_URL: `${data.admin_url}/app/orders/${data.order.id}`,
    },
  }),
  [EmailTemplates.SHIPMENT_CREATED]: (data) => {
    const labels = data.tracking.filter((label) => label.tracking_number || label.tracking_url)
    return {
      variables: {
        ...orderVariables(data.order),
        TRACKING:
          labels.map((label) => label.tracking_number || label.tracking_url).join("\n") ||
          "Tracking details will follow.",
        TRACK_URL: labels.find((label) => label.tracking_url)?.tracking_url ?? `${data.storefront_url}/tracking`,
        STOREFRONT_URL: data.storefront_url,
      },
    }
  },
  [EmailTemplates.CONTACT_MESSAGE]: (data) => ({
    variables: {
      SUBJECT: data.subject || "New message",
      NAME: data.name,
      SENDER_EMAIL: data.email,
      ORDER_REF: data.order_number ? ` · Order ${data.order_number}` : "",
      MESSAGE: data.message,
    },
  }),
  [EmailTemplates.PASSWORD_RESET]: (data) => ({ variables: { RESET_URL: data.reset_url } }),
  [EmailTemplates.NEWSLETTER_OFFER]: (data) => {
    // The unsubscribe link (data.unsubscribe_url, in the visitor's country) is added by buildEmail.
    const links = { SHOP_URL: data.shop_url }
    if (!data.offer) return { template: EmailTemplates.NEWSLETTER_WELCOME, variables: links }
    return {
      variables: {
        ...links,
        HEADLINE: data.offer.headline || "VETUD offers",
        DISCOUNT: data.offer.discount,
        CODE: data.offer.code,
        VALIDITY: data.offer.ends_at ? `Valid until ${dateTime(data.offer.ends_at)}.` : "",
        DESCRIPTION: data.offer.description ?? "",
      },
    }
  },
  [EmailTemplates.CUSTOMER_WELCOME]: (data) => ({
    variables: { NAME_SUFFIX: data.first_name ? `, ${data.first_name}` : "", STOREFRONT_URL: data.storefront_url },
  }),
  [EmailTemplates.SIGN_IN_CODE]: (data) => ({
    variables: {
      CODE: String(data.code).replace(/\D/g, "").slice(0, 6),
      MINUTES: String(Number(data.minutes) || 10),
      GREETING: data.first_name ? `Hi ${data.first_name},` : "Hi,",
    },
  }),
  [EmailTemplates.USER_INVITE]: (data) => ({
    variables: {
      INVITE_URL: data.invite_url,
      EXPIRY_NOTE: data.expires_at ? `The link expires on ${dateTime(data.expires_at)}.` : "",
    },
  }),
  [EmailTemplates.PAYMENT_RECEIVED]: (data) => ({
    variables: {
      ...orderVariables(data.order),
      PAYMENT_LINE: data.manual_payment
        ? "Your bank transfer has arrived and has been matched to your order."
        : "Your payment has been confirmed.",
      AMOUNT: money(data.amount, data.order.currency_code),
      STOREFRONT_URL: data.storefront_url,
    },
  }),
  [EmailTemplates.ORDER_CANCELED]: (data) => ({
    variables: {
      ...orderVariables(data.order),
      PAYMENT_NOTE: data.paid
        ? "Your payment will be refunded to the original payment method. We'll email you when the refund is issued."
        : "No payment was taken for this order. If you had already sent a bank transfer, reply to this email and we'll return it.",
      STOREFRONT_URL: data.storefront_url,
    },
  }),
  [EmailTemplates.REFUND_ISSUED]: (data) => ({
    variables: {
      ORDER_NUMBER: orderNumber(data.order),
      REFUND_AMOUNT: money(data.amount, data.order.currency_code),
      ORDER_TOTAL: money(data.order.total, data.order.currency_code),
      STOREFRONT_URL: data.storefront_url,
    },
  }),
  [EmailTemplates.ORDER_DELIVERED]: (data) => ({
    variables: { ...orderVariables(data.order), STOREFRONT_URL: data.storefront_url },
  }),
  [EmailTemplates.RETURN_RECEIVED]: (data) => {
    const refund = Number(data.refund_amount ?? 0)
    return {
      variables: {
        ORDER_NUMBER: orderNumber(data.order),
        RETURN_ITEMS: data.items.map((item) => `${item.title} × ${item.quantity}`).join("\n"),
        REFUND_LINE:
          refund > 0
            ? `Refund due: ${money(refund, data.order.currency_code)}. We'll email you when it's issued.`
            : "We'll be in touch if anything else is needed.",
        STOREFRONT_URL: data.storefront_url,
      },
    }
  },
}

/** Emails to the owner and the admin team ("audience": "owner" in templates.json): no unsubscribe link. */
const OWNER_TEMPLATES = new Set<string>([
  EmailTemplates.ORDER_PLACED_ADMIN,
  EmailTemplates.PAYMENT_RECEIPT_ADMIN,
  EmailTemplates.CONTACT_MESSAGE,
  EmailTemplates.USER_INVITE,
  EmailTemplates.NEWSLETTER_SIGNUP_ADMIN,
  EmailTemplates.GUEST_CHECKOUT_ADMIN,
])

/**
 * The signed link behind "Unsubscribe" at the bottom of every customer email (owner request
 * 2026-11-28). The storefront sends an address without a country to the visitor's own country.
 */
export function unsubscribeUrl(to: string) {
  const email = to.trim().toLowerCase()
  const query = new URLSearchParams({ email, token: unsubscribeToken(email) })
  return `${emailSettings().storefrontUrl}/newsletter/unsubscribe?${query}`
}

/**
 * The Resend template to use and its escaped variables, or null for an unknown template. With the
 * recipient's address, customer emails also get UNSUBSCRIBE_URL.
 */
export function buildEmail(template: string, data: Record<string, unknown>, to?: string) {
  const builder = builders[template]
  if (!builder) return null
  const { template: resolved = template as EmailTemplate, variables: own, subject } = builder(data as Data)
  const contact = template === EmailTemplates.CONTACT_MESSAGE
  const given = typeof data.unsubscribe_url === "string" ? data.unsubscribe_url : undefined
  // Without JWT_SECRET there is no signed link; the template then falls back to "email us to unsubscribe".
  const link = OWNER_TEMPLATES.has(template)
    ? undefined
    : (given ?? (to && process.env.JWT_SECRET ? unsubscribeUrl(to) : undefined))
  const variables = link ? { ...own, UNSUBSCRIBE_URL: link } : own
  return {
    template: resolved,
    variables: Object.fromEntries(Object.entries(variables).map(([key, value]) => [key, escape(value)])),
    // A subject is plain text, so the customer's own words are sent unescaped there.
    subject: contact ? `Contact form: ${variables.SUBJECT} (${variables.NAME})` : subject,
    replyTo: contact ? (data as Data).email : undefined,
  }
}
