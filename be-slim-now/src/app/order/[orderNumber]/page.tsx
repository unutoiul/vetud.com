import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { CountryProvider } from "@/components/CountryProvider"
import LangScope from "@/components/LangScope"
import { MessagesProvider } from "@/components/MessagesProvider"
import OrderPayment from "@/components/OrderPayment"
import { strengthLabel } from "@/config/site"
import { loadMessages } from "@/i18n"
import { findOrderRow } from "@/lib/db"
import { isValidOrderKey, paymentMethods, paymentState } from "@/lib/payment"
import { pricingCountry } from "@/lib/pricing"
import { listReceipts } from "@/lib/receipts"

export const metadata: Metadata = {
  title: "Your order · BeSlimNow",
  robots: { index: false, follow: false },
}

/**
 * One order's own page, opened with the key from the buyer's email: pay, see whether the payment
 * arrived, try again. Paying with Wise happens here: QR code, link and the receipt upload. Buyers finish on the payment provider's page and come back here themselves.
 * It shows the order and the total, never the address or phone number.
 */
export default async function OrderPage({ params, searchParams }: PageProps<"/order/[orderNumber]">) {
  const [{ orderNumber }, { key }] = await Promise.all([params, searchParams])
  if (!isValidOrderKey(orderNumber, key)) notFound()
  const order = await findOrderRow(orderNumber)
  if (!order) notFound()

  const country = pricingCountry(order.country)
  const [messages, state, methods, receipts] = await Promise.all([
    loadMessages(country),
    paymentState(order),
    paymentMethods(order),
    listReceipts(orderNumber),
  ])
  return (
    <CountryProvider country={country}>
      <LangScope>
        <MessagesProvider country={country} messages={messages}>
          <OrderPayment
            orderNumber={orderNumber}
            orderKey={String(key)}
            item={`${order.quantity} × ${messages.products[order.product as "tz2" | "retatrutide"].fullName} · ${strengthLabel(order.strength as "20mg" | "40mg").replace(" ", "\u00a0")}`}
            total={order.total}
            initialState={state}
            opened={order.payment_attempts > 0}
            methods={methods}
            receipts={receipts}
          />
        </MessagesProvider>
      </LangScope>
    </CountryProvider>
  )
}
