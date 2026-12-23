import { randomInt } from "node:crypto"
import { NextResponse, type NextRequest } from "next/server"
import { CONTACTS } from "@/config/site"
import { saveOrderRow, updateOrderRow, type OrderRow } from "@/lib/db"
import { sendTemplate } from "@/lib/email/send"
import { RESEND_TEMPLATE_IDS } from "@/lib/email/template-ids"
import {
  adminVariables,
  confirmationVariables,
  payOnlineVariables,
  payWiseVariables,
  wiseConfirmationVariables,
  type EmailTemplate,
} from "@/lib/email/templates"
import { orderTotal, parseOrder, type AppliedCode } from "@/lib/order"
import { onlyWise, orderPageUrl, paymentMethods } from "@/lib/payment"
import { currencyOf, pricingCountry } from "@/lib/pricing"
import { checkPromoCode } from "@/lib/promo"
import { limited } from "@/lib/rate-limit"

/**
 * One way to order: the form posts here, the order is saved in the shop database (table `beslimnow_orders`), the buyer
 * gets a confirmation with payment details and the owner gets an alert.
 *
 * Where the buyer can pay online (lib/payment.ts), the answer also has `payUrl`, the order's page,
 * which takes them to the payment page; their email then has that link instead of bank details.
 */

function orderNumber(date: Date) {
  const stamp = date.toISOString().slice(2, 10).replace(/-/g, "")
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  const suffix = Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join("")
  return `VP-${stamp}-${suffix}`
}

export async function POST(request: NextRequest) {
  if (limited(request, "order", 5, 10 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Too many orders from this connection. Please message us instead." },
      { status: 429 },
    )
  }

  const body = await request.json().catch(() => null)
  const parsed = parseOrder(body)
  if (!parsed.ok)
    return NextResponse.json({ error: "Please check the highlighted fields.", fields: parsed.errors }, { status: 400 })
  const { order } = parsed

  // A discount code is a Medusa promotion in the shop; the shop says whether it counts and how much.
  let code: AppliedCode | null = null
  if (order.promoCode) {
    try {
      code = await checkPromoCode(order.promoCode)
    } catch (error) {
      console.error("[order] couldn't check the discount code", error)
      return NextResponse.json(
        { error: "We couldn't check your discount code. Please try again in a moment, or remove the code." },
        { status: 503 },
      )
    }
    if (!code) {
      return NextResponse.json(
        { error: "That discount code isn't valid.", fields: { promoCode: "This code isn't valid." } },
        { status: 400 },
      )
    }
  }

  const placedAt = new Date()
  const number = orderNumber(placedAt)

  // Bots fill every field. Pretend it worked and send nothing.
  if (order.website) return NextResponse.json({ orderNumber: number })

  // Priced for the country it ships to, exactly as the form showed it.
  const amounts = orderTotal(order.product, order.strength, order.quantity, code?.percent ?? 0, order.country)
  const { total } = amounts
  const currency = currencyOf(pricingCountry(order.country))

  const row: OrderRow = {
    order_number: number,
    placed_at: placedAt.toISOString(),
    product: order.product,
    strength: order.strength,
    quantity: order.quantity,
    currency,
    unit_regular: amounts.regular,
    unit_price: amounts.unit,
    regular_total: amounts.regularTotal,
    subtotal: amounts.subtotal,
    code_discount: amounts.codeDiscount,
    total,
    promo_code: code?.code ?? null,
    name: order.name,
    email: order.email,
    phone: order.phone,
    contact_app: order.contactApp,
    contact_handle: order.contactHandle || null,
    country: order.country,
    address: order.address,
    city: order.city,
    postal_code: order.postalCode,
    note: order.note || null,
    research_use_confirmed: false,
    confirmation_sent: false,
  }

  // The payment page reads the order back, so it has to be saved before the buyer is sent there. If
  // that fails, the order goes on as one paid by the details in the email.
  let payUrl: string | undefined
  const methods = await paymentMethods({ email: order.email, currency, country: order.country })
  if (methods) {
    try {
      await saveOrderRow(row)
      payUrl = orderPageUrl(number)
    } catch (error) {
      console.error(`[order ${number}] saving failed, so no online payment`, error)
    }
  }

  // Wise only (no card or crypto for this buyer): the email shows the Wise QR code and the receipt
  // link, in the older confirmation template until order-pay-wise is published.
  const buyerEmail = (): { template: EmailTemplate; variables: Record<string, string> } =>
    !payUrl
      ? { template: "order-confirmation", variables: confirmationVariables(order, number, code) }
      : !onlyWise(methods)
        ? { template: "order-pay-online", variables: payOnlineVariables(order, number, code, payUrl) }
        : RESEND_TEMPLATE_IDS["order-pay-wise"]
          ? { template: "order-pay-wise", variables: payWiseVariables(order, number, code, payUrl) }
          : { template: "order-confirmation", variables: wiseConfirmationVariables(order, number, code, payUrl) }

  const owner = process.env.STORE_OWNER_EMAIL || CONTACTS.email
  const [buyer, admin] = await Promise.allSettled([
    sendTemplate({ ...buyerEmail(), to: order.email, replyTo: CONTACTS.email }),
    sendTemplate({
      template: "order-admin",
      to: owner,
      variables: adminVariables(order, number, placedAt, code),
      replyTo: order.email,
    }),
  ])
  if (admin.status === "rejected") console.error(`[order ${number}] owner alert failed`, admin.reason)

  // Saved even when the buyer's email failed (confirmation_sent false), so no order is lost. A
  // database problem never blocks the order: the owner alert still has every detail.
  const confirmationSent = buyer.status === "fulfilled"
  try {
    if (!payUrl) await saveOrderRow({ ...row, confirmation_sent: confirmationSent })
    else if (confirmationSent) await updateOrderRow(number, { confirmation_sent: true })
  } catch (error) {
    console.error(`[order ${number}] saving to the database failed`, error)
  }

  if (buyer.status === "rejected") {
    console.error(`[order ${number}] buyer confirmation failed`, buyer.reason)
    // Someone paying online doesn't need the email to go on; without it nobody else could pay.
    if (!payUrl)
      return NextResponse.json(
        {
          error:
            "We couldn't send your confirmation email. Please check the address, or message us to finish your order.",
        },
        { status: 502 },
      )
  }

  console.info(
    `[order ${number}] ${order.quantity} × ${order.product} ${order.strength} to ${order.country}${code ? ` +${code.code}` : ""} = ${total} ${currency}`,
  )
  return NextResponse.json({ orderNumber: number, total, currency, payUrl })
}
