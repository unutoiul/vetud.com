"use client"
import { useContentTranslator } from "@/i18n/use-content-translator"

import { useTranslations } from "next-intl"

import { CheckCircleIcon, ArrowUpRightIcon as NorthEastIcon } from "@/components/brand/Icon"
import Alert from "@mui/material/Alert"
import Box from "@mui/material/Box"
import Button from "@mui/material/Button"
import Grid from "@mui/material/Grid"
import Skeleton from "@mui/material/Skeleton"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import { useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { AMBOSS_PAY_LINK, ambossOrderLink } from "@/lib/amboss"
import { sdk } from "@/lib/medusa/sdk"
import { confirmationPayment, orderNumber, WISE_PAYMENT_MESSAGE, type CustomerOrder } from "@/lib/orders"
import { parseOrderReceipt, receiptCartId } from "@/lib/order-receipt"
import { ButtonLink } from "../common/links"
import { useAccount } from "../account/AccountProvider"
import { useCountryCode } from "../store/StoreProvider"
import GuestAccountOffer from "./GuestAccountOffer"
import OrderReceiptSummary from "./OrderReceiptSummary"
import { WisePaymentPanel } from "./WisePayment"

/** The copy saved at checkout in this tab: the signed-in member's, or a guest's when customerId is omitted. */
function readStoredOrder(id: string, customerId?: string): CustomerOrder | null {
  try {
    const stored = window.sessionStorage.getItem(`vetud_order_${id}`)
    return parseOrderReceipt(stored, id, customerId)
  } catch {
    return null
  }
}

/** The Amboss "Pay" link saved at checkout in this tab, for a shopper who came back without paying. */
function readPayLink(id: string) {
  try {
    return window.sessionStorage.getItem(AMBOSS_PAY_LINK(id))
  } catch {
    return null
  }
}

function readGuestCartId(id: string) {
  try {
    return receiptCartId(window.sessionStorage.getItem(`vetud_order_${id}`), id)
  } catch {
    return null
  }
}

export default function OrderConfirmation() {
  const ct = useContentTranslator()
  const act = useTranslations("Actions")
  const { customer } = useAccount()
  const params = useSearchParams()
  const countryCode = useCountryCode()
  const id = params.get("id") ?? ""
  const [result, setResult] = useState<{
    id: string
    customerId?: string
    order: CustomerOrder | null
    authoritative: boolean
    guestCartId?: string | null
    payLink?: string | null
    /** A guest's unpaid Wise order, as the shop confirmed it for the order's email address. */
    wise?: boolean
  }>({ id: "", order: null, authoritative: false })
  // Reloads the order after a guest puts it into an account.
  const [refreshes, setRefreshes] = useState(0)
  // Stays after the reload, when the order is shown from the new account.
  const [addedToAccount, setAddedToAccount] = useState(false)
  const customerId = customer?.id

  useEffect(() => {
    let cancelled = false
    if (!id) return
    sdk.client
      .fetch<{ order: CustomerOrder }>(`/store/account/orders/${encodeURIComponent(id)}`, { cache: "no-store" })
      .then(({ order: fetched }) => {
        if (cancelled) return
        const payLink = ambossOrderLink(fetched.payment_summary?.checkout_url, countryCode)
        setResult({ id, customerId, order: fetched, authoritative: true, payLink })
      })
      .catch(() => {
        if (cancelled) return
        // Fall back to the copy saved at checkout (same browser tab): the member's, or a guest's.
        const memberCopy = customerId ? readStoredOrder(id, customerId) : null
        const guestCopy = memberCopy ? null : readStoredOrder(id)
        const copy = memberCopy ?? guestCopy
        const fallback = {
          id,
          customerId,
          order: copy,
          authoritative: false,
          guestCartId: guestCopy ? readGuestCartId(id) : null,
          payLink: ambossOrderLink(readPayLink(id), countryCode),
        }
        setResult(fallback)
        if (!copy?.email) return
        // A guest can't read the order from an account, but the order's email address proves it's
        // theirs to the receipt route, which says whether it's an unpaid Wise order: then the Wise
        // details and the receipt upload are shown here too.
        sdk.client
          .fetch<{ order: { manual_payment: boolean; paid: boolean; canceled: boolean } }>(
            "/store/payment-receipts/order",
            { method: "POST", body: { order_id: id, email: copy.email }, cache: "no-store" },
          )
          .then(({ order: found }) => {
            if (!cancelled && found.manual_payment && !found.paid && !found.canceled)
              setResult({ ...fallback, wise: true })
          })
          .catch(() => {})
      })
    return () => {
      cancelled = true
    }
  }, [id, customerId, refreshes, countryCode])

  // A changed URL/account must never temporarily display the previous order.
  const current = result.id === id && result.customerId === customer?.id
  const order = current ? result.order : null
  const authoritative = current && result.authoritative

  if (!order) {
    return current || !id ? (
      <Alert severity="warning">
        {ct("We couldn't load this order. Sign in to the account used at checkout, or check your confirmation email.")}
      </Alert>
    ) : (
      <Skeleton variant="rounded" height={360} />
    )
  }

  const number = orderNumber(order)
  const payment = confirmationPayment(order, authoritative)
  const wiseGuest = !authoritative && Boolean(result.wise)
  const { paid } = payment
  const manual = payment.manual || wiseGuest
  const message = wiseGuest ? WISE_PAYMENT_MESSAGE : payment.message
  const payLink = !paid && current ? result.payLink : null

  return (
    <Grid container spacing={{ xs: 4, md: 6 }}>
      <Grid size={{ xs: 12, md: 7 }}>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", mb: 2 }}>
          <CheckCircleIcon sx={{ color: "success.main", fontSize: 32 }} />
          <Typography variant="h3" component="h2">
            {ct(paid ? `Payment received for order ${number}.` : `Order ${number} received.`)}
          </Typography>
        </Stack>
        <Typography sx={{ color: "text.secondary", mb: 4 }}>
          {ct.rich(
            "A confirmation is on its way to <slot0>{v0}</slot0>. {v1}",
            { v0: ct(order.email), v1: ct(message) },
            { slot0: (chunks) => <strong key="slot0">{chunks}</strong> },
          )}
        </Typography>

        {payLink ? (
          <Alert
            severity="info"
            sx={{ mb: 4 }}
            action={
              <Button component="a" href={payLink} color="inherit" size="small">
                {ct("Pay with Cash App")}
              </Button>
            }
          >
            {ct("Haven't finished paying? Open your Cash App payment again. We ship once it's confirmed.")}
          </Alert>
        ) : null}

        {manual ? (
          <WisePaymentPanel
            order={{ id: order.id, number, total: Number(order.total ?? 0), currency_code: order.currency_code }}
            proof={{ email: order.email ?? undefined }}
          />
        ) : null}

        {addedToAccount ? (
          <Alert severity="success" sx={{ mb: 4 }}>
            {ct("Done. This order is now in your account, where you can follow it.")}
          </Alert>
        ) : result.guestCartId && order.email ? (
          <GuestAccountOffer
            orderId={order.id}
            email={order.email}
            cartId={result.guestCartId}
            onAdded={() => {
              setAddedToAccount(true)
              setRefreshes((count) => count + 1)
            }}
          />
        ) : null}

        <Typography variant="h5" component="h3" sx={{ mb: 2 }}>
          {ct("What happens next")}
        </Typography>
        <Stack spacing={2}>
          {[
            ...(manual
              ? [
                  [
                    "01",
                    "Pay with Wise",
                    "Pay the amount due with your order number as reference, then upload your receipt above.",
                  ],
                ]
              : []),
            [
              "02",
              "We confirm and pack",
              paid
                ? "We confirm your order by email and pack it with lot documentation."
                : "Once the payment arrives we confirm by email and pack your order with lot documentation.",
            ],
            ["03", "Tracked delivery", "You receive a tracking link as soon as the parcel ships."],
          ].map(([step, title, text]) => (
            <Stack key={step} direction="row" spacing={2}>
              <Typography variant="mono" sx={{ color: "secondary.main", pt: "2px" }}>
                {ct(step)}
              </Typography>
              <Box>
                <Typography sx={{ fontWeight: 600 }}>{ct(title)}</Typography>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  {ct(text)}
                </Typography>
              </Box>
            </Stack>
          ))}
        </Stack>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 4 }}>
          <ButtonLink href={customer ? "/account/orders" : "/tracking"} variant="outlined">
            {ct(customer ? act("ordersTracking") : act("trackParcel"))}
          </ButtonLink>
          <ButtonLink href="/shop" variant="contained" endIcon={<NorthEastIcon />}>
            {act("continueShopping")}
          </ButtonLink>
          <ButtonLink href={`/contact?subject=${encodeURIComponent(`Order ${number}`)}`} variant="outlined">
            {act("orderHelp")}
          </ButtonLink>
        </Stack>
      </Grid>

      <Grid size={{ xs: 12, md: 5 }}>
        <OrderReceiptSummary order={order} />
      </Grid>
    </Grid>
  )
}
