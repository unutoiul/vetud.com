"use client"

import Alert from "@mui/material/Alert"
import Box from "@mui/material/Box"
import Button from "@mui/material/Button"
import Skeleton from "@mui/material/Skeleton"
import Stack from "@mui/material/Stack"
import TextField from "@mui/material/TextField"
import Typography from "@mui/material/Typography"
import { useSearchParams } from "next/navigation"
import { useEffect, useState, type FormEvent } from "react"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { SITE } from "@/lib/config"
import { sdk } from "@/lib/medusa/sdk"
import { ButtonLink } from "../common/links"
import { WisePaymentPanel, type ReceiptProof } from "./WisePayment"

type Lookup = {
  order: {
    id: string
    number: string
    total: number
    currency_code: string
    manual_payment: boolean
    paid: boolean
    canceled: boolean
  }
  receipts: { id: string; file_name: string; uploaded_at: string }[]
}

type State =
  | { status: "loading" }
  | { status: "ask-email"; error?: string }
  | { status: "ready"; lookup: Lookup; proof: ReceiptProof }

function lookup(orderId: string, proof: ReceiptProof) {
  return sdk.client.fetch<Lookup>("/store/payment-receipts/order", {
    method: "POST",
    body: { order_id: orderId, ...proof },
  })
}

/**
 * The page behind "Upload your receipt" in the order email (/order/receipt?order=…&key=…). The key
 * opens it; without one (or a broken link) the buyer types the order's email address instead.
 */
export default function ReceiptPage() {
  const ct = useContentTranslator()
  const params = useSearchParams()
  const orderId = params.get("order") ?? ""
  const key = params.get("key") ?? ""
  // Without a key in the link, the buyer proves the order with its email instead.
  const [state, setState] = useState<State>(orderId && key ? { status: "loading" } : { status: "ask-email" })
  const [email, setEmail] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!orderId || !key) return
    let cancelled = false
    lookup(orderId, { key })
      .then((result) => !cancelled && setState({ status: "ready", lookup: result, proof: { key } }))
      .catch(() => !cancelled && setState({ status: "ask-email" }))
    return () => {
      cancelled = true
    }
  }, [orderId, key])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!email.trim()) return
    setBusy(true)
    try {
      const proof = { email: email.trim() }
      setState({ status: "ready", lookup: await lookup(orderId, proof), proof })
    } catch {
      setState({
        status: "ask-email",
        error: ct("That email doesn't match this order. Use the address you ordered with, or message us."),
      })
    } finally {
      setBusy(false)
    }
  }

  if (!orderId)
    return (
      <Alert severity="warning">
        {ct("This link is missing the order. Open the link in your order email, or sign in to see your orders.")}
      </Alert>
    )

  if (state.status === "loading") return <Skeleton variant="rounded" height={420} />

  if (state.status === "ask-email")
    return (
      <Box component="form" onSubmit={(event) => void submit(event)} sx={{ maxWidth: 480 }}>
        <Typography sx={{ mb: 2, color: "text.secondary" }}>
          {ct("Enter the email address you ordered with to see the payment details and upload your receipt.")}
        </Typography>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ alignItems: { sm: "flex-end" } }}>
          <TextField
            label={ct("Email")}
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            fullWidth
          />
          <Button type="submit" variant="contained" disabled={busy} sx={{ flexShrink: 0, minHeight: 48 }}>
            {ct("Continue")}
          </Button>
        </Stack>
        {state.error ? (
          <Alert severity="error" sx={{ mt: 2 }}>
            {state.error}
          </Alert>
        ) : null}
      </Box>
    )

  const { order, receipts } = state.lookup
  const help = (
    <ButtonLink href={`/contact?subject=${encodeURIComponent(`Order ${order.number}`)}`} variant="outlined">
      {ct("Message us")}
    </ButtonLink>
  )
  if (order.canceled)
    return (
      <Stack spacing={2} sx={{ alignItems: "flex-start" }}>
        <Alert severity="warning">{ct(`Order ${order.number} was cancelled. Already paid? Message us and we'll sort it out.`)}</Alert>
        {help}
      </Stack>
    )
  if (order.paid)
    return (
      <Stack spacing={2} sx={{ alignItems: "flex-start" }}>
        <Alert severity="success">
          {ct(`We've confirmed your payment for order ${order.number}. You'll get the tracking link by email when it ships.`)}
        </Alert>
        <ButtonLink href="/tracking" variant="outlined">
          {ct("Track your parcel")}
        </ButtonLink>
      </Stack>
    )
  if (!order.manual_payment)
    return (
      <Stack spacing={2} sx={{ alignItems: "flex-start" }}>
        <Alert severity="info">
          {ct(`Order ${order.number} is paid another way, so there's nothing to upload. Questions? Write to ${SITE.email}.`)}
        </Alert>
        {help}
      </Stack>
    )

  return (
    <Box sx={{ maxWidth: 760 }}>
      <WisePaymentPanel
        order={{ id: order.id, number: order.number, total: order.total, currency_code: order.currency_code }}
        proof={state.proof}
        initialReceipts={receipts}
      />
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        sx={{
          alignItems: { xs: "flex-start", sm: "center" },
          justifyContent: "space-between",
          px: { xs: 2.5, md: 3.5 },
          py: 2.25,
          borderRadius: 3,
          border: "1px solid",
          borderColor: "divider",
          bgcolor: "background.paper",
        }}
      >
        <Box>
          <Typography sx={{ fontWeight: 600 }}>{ct("Questions about your payment?")}</Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {ct("Message us and we'll help. Your order number is already filled in.")}
          </Typography>
        </Box>
        <Box sx={{ flexShrink: 0 }}>{help}</Box>
      </Stack>
    </Box>
  )
}
