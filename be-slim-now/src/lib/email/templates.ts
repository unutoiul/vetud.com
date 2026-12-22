import "server-only"
import { OFFER, PRODUCTS, SITE, WISE, contactLinks, strengthLabel, type ProductId, type Strength } from "@/config/site"
import { MARKETS } from "@/config/markets"
import type { Payment } from "@/lib/collectnexchange"
import { countryName } from "@/lib/countries"
import type { SavedOrder } from "@/lib/db"
import { CONTACT_APP_LABELS, orderTotal, type OrderInput } from "@/lib/order"
import { formatPrice, formatPriceWithCode, pricingCountry } from "@/lib/pricing"

/**
 * Turns an order or a subscription into each Resend template's variables. The wording and layout
 * live in emails/ (templates.json + templates/), never here.
 */
export type EmailTemplate =
  | "order-confirmation"
  | "order-pay-online"
  | "order-pay-wise"
  | "order-admin"
  | "payment-received"
  | "payment-admin"
  | "promo-code"
  | "subscribe-admin"
  | "new-client"

/** Values go into the template HTML as-is, so customer input must be escaped. */
function escape(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
}

const escapeAll = (variables: Record<string, string>) =>
  Object.fromEntries(Object.entries(variables).map(([key, value]) => [key, escape(value)]))

function shared(order: OrderInput, orderNumber: string, withCode: boolean) {
  const product = PRODUCTS[order.product]
  // Amounts in the currency of the country the order ships to, written the way people there write them.
  const amounts = orderTotal(order.product, order.strength, order.quantity, withCode, order.country)
  const country = pricingCountry(order.country)
  const money = (amount: number) => formatPrice(amount, country)
  const contactPref =
    order.contactApp === "email"
      ? "email"
      : `${CONTACT_APP_LABELS[order.contactApp]}${order.contactHandle ? ` (${order.contactHandle})` : ` (${order.phone})`}`
  const savings = [
    OFFER.salePercent
      ? `${OFFER.saleLabel} −${OFFER.salePercent}%: −${money(amounts.regularTotal - amounts.subtotal)}`
      : "",
    withCode ? `Subscriber code ${order.promoCode} −${OFFER.subscriberPercent}%: −${money(amounts.codeDiscount)}` : "",
  ]
    .filter(Boolean)
    .join("\n")
  return {
    SITE_URL: SITE.url,
    NAME: order.name,
    ORDER_NUMBER: orderNumber,
    ITEM: `${product.fullName} · ${strengthLabel(order.strength)}`,
    QUANTITY: String(order.quantity),
    UNIT_PRICE: money(amounts.regular),
    // With the currency code, so "kr" or "$" can't be mistaken for another currency when paying.
    ORDER_TOTAL: formatPriceWithCode(amounts.total, country),
    SAVINGS: savings || "Regular price",
    SHIP_TO: [order.name, order.address, `${order.postalCode} ${order.city}`, countryName(order.country)].join("\n"),
    CONTACT_PREF: contactPref,
  }
}

export function confirmationVariables(order: OrderInput, orderNumber: string, withCode: boolean) {
  const payment = [process.env.PAYMENT_BANK_DETAILS, process.env.PAYMENT_CRYPTO_DETAILS]
    .map((line) => line?.trim())
    .filter(Boolean)
    .join("\n")
  // The buyer's own contact choice (CONTACT_PREF) stays out of their email: it only goes to the owner.
  const variables: Partial<ReturnType<typeof shared>> = shared(order, orderNumber, withCode)
  delete variables.CONTACT_PREF
  return {
    ...escapeAll({
      ...variables,
      PAYMENT_INSTRUCTIONS:
        process.env.PAYMENT_INSTRUCTIONS?.trim() ||
        "Pay using the details below and put your order number in the payment reference. We ship as soon as the payment arrives.",
      PAYMENT_DETAILS:
        payment || "We'll send your payment details within a few hours, by email and on the app you chose.",
    }),
    ...contactVariables(),
  }
}

/** Our contact links: plain for the text part, short clickable words for the HTML part (escaped piece by piece). */
function contactVariables() {
  const links = contactLinks()
  return {
    CONTACT_LINKS_TEXT: escape(
      links.map((link) => `${link.label}: ${link.key === "email" ? link.value : link.href}`).join("\n"),
    ),
    CONTACT_LINKS: links
      .map((link) => {
        return `<a href="${escape(link.href)}" style="color:#3268aa;text-decoration:underline">${escape(link.label)}</a>`
      })
      .join(" &middot; "),
  }
}

/** The confirmation for an order that can be paid online: a button to its payment page instead of bank details. */
export function payOnlineVariables(order: OrderInput, orderNumber: string, withCode: boolean, payUrl: string) {
  const variables: Partial<ReturnType<typeof shared>> = shared(order, orderNumber, withCode)
  delete variables.CONTACT_PREF
  return { ...escapeAll({ ...variables, PAY_URL: payUrl }), ...contactVariables() }
}

/**
 * The confirmation for an order paid with Wise (owner, 2026-12-23): the QR code, the Wise link and a
 * button to the order page, where the buyer uploads the receipt.
 */
export function payWiseVariables(order: OrderInput, orderNumber: string, withCode: boolean, orderUrl: string) {
  const variables: Partial<ReturnType<typeof shared>> = shared(order, orderNumber, withCode)
  delete variables.CONTACT_PREF
  return {
    ...escapeAll({ ...variables, WISE_URL: WISE.payUrl, WISE_LINK: WISE.label, PAY_URL: orderUrl }),
    ...contactVariables(),
  }
}

/** The same steps for the older confirmation template, until order-pay-wise is published. */
export function wiseConfirmationVariables(order: OrderInput, orderNumber: string, withCode: boolean, orderUrl: string) {
  const variables: Partial<ReturnType<typeof shared>> = shared(order, orderNumber, withCode)
  delete variables.CONTACT_PREF
  return {
    ...escapeAll({
      ...variables,
      PAYMENT_INSTRUCTIONS:
        "Pay with Wise, put your order number in the payment reference, then upload your receipt. We ship as soon as the payment arrives.",
      PAYMENT_DETAILS: [
        `Pay with Wise: ${WISE.payUrl}`,
        `Payment reference: ${orderNumber}`,
        `Upload your receipt: ${orderUrl}`,
      ].join("\n"),
    }),
    ...contactVariables(),
  }
}

/** A saved order for the payment emails, with the amount that was really charged. */
function savedOrder(order: SavedOrder) {
  const country = pricingCountry(order.country)
  const total = new Intl.NumberFormat(MARKETS[country].locale, {
    style: "currency",
    currency: order.currency,
    currencyDisplay: "code",
    maximumFractionDigits: 0,
  }).format(order.total)
  return {
    SITE_URL: SITE.url,
    NAME: order.name,
    ORDER_NUMBER: order.order_number,
    ITEM: `${order.quantity} × ${PRODUCTS[order.product as ProductId].fullName} · ${strengthLabel(order.strength as Strength)}`,
    ORDER_TOTAL: total,
    SHIP_TO: [order.name, order.address, `${order.postal_code} ${order.city}`, countryName(order.country)].join("\n"),
  }
}

/** The buyer's receipt. */
export function paidVariables(order: SavedOrder) {
  return { ...escapeAll(savedOrder(order)), ...contactVariables() }
}

/** The owner's go-ahead to ship, or the warning not to: a test payment, or an order paid twice. */
export function paidAdminVariables(order: SavedOrder, payment: Payment, twice: boolean) {
  const provider = payment.provider === "amboss" ? "Amboss" : "Collect&Exchange"
  const refund =
    payment.provider === "amboss"
      ? "refund this second payment from the Amboss dashboard"
      : "ask Collect&Exchange to refund this second payment"
  const [headline, next] = payment.test
    ? [
        "TEST payment",
        `This came from ${payment.provider === "amboss" ? "an Amboss sandbox" : "a Collect&Exchange test terminal"}: no money moved. Don't ship anything.`,
      ]
    : twice
      ? ["PAID TWICE", `This order was already paid. Don't ship it again: ${refund}.`]
      : order.status === "awaiting_payment"
        ? ["Paid", "The payment has arrived. You can pack and ship this order."]
        : ["Paid, check first", `This order was already marked "${order.status}" when the payment arrived.`]
  return escapeAll({
    ...savedOrder(order),
    HEADLINE: headline,
    NEXT_STEP: next,
    CUSTOMER_EMAIL: order.email,
    PHONE: order.phone,
    NOTE: order.note || "None",
    PAYMENT_PROVIDER: provider,
    PAYMENT_ID: payment.id,
  })
}

export function adminVariables(order: OrderInput, orderNumber: string, placedAt: Date, withCode: boolean) {
  return escapeAll({
    ...shared(order, orderNumber, withCode),
    CUSTOMER_EMAIL: order.email,
    PHONE: order.phone,
    NOTE: order.note || "None",
    PLACED_AT: utc(placedAt),
  })
}

export function promoCodeVariables(code: string) {
  return escapeAll({
    SITE_URL: SITE.url,
    CODE: code,
    PERCENT: `${OFFER.subscriberPercent}%`,
    OFFER_LINE: OFFER.salePercent
      ? `It comes on top of our ${OFFER.saleLabel} offer of ${OFFER.salePercent}% off every pen.`
      : "Use it on any pen.",
  })
}

export function subscribeAdminVariables(email: string, at: Date) {
  return escapeAll({ SITE_URL: SITE.url, SUBSCRIBER_EMAIL: email, SUBSCRIBED_AT: utc(at) })
}
/** Turns a new-client sign-up into the new-client Resend template's variables. */
export function newClientVariables(name: string, overrides: Partial<Record<string, string>> = {}) {
  return escapeAll({
    SITE_URL: SITE.url,
    NAME: name,
    WELCOME_LINE:
      "Thank you for placing your trust in VETUD. This email introduces the two pens in our peptide series and how to order more.",
    PRODUCTS_LINE:
      "VETUD offers two precision pens for weight-management research, each boxed with 12 needles and a booklet.",
    CONTACT_LINKS: contactLinks()
      .map((link) => `${link.label}: ${link.key === "email" ? link.value : link.href}`)
      .join("\n"),
    ...overrides,
  })
}

const utc = (date: Date) => date.toISOString().replace("T", " ").slice(0, 16) + " UTC"
