"use client"

import Alert from "@mui/material/Alert"
import Box from "@mui/material/Box"
import Button from "@mui/material/Button"
import CircularProgress from "@mui/material/CircularProgress"
import Divider from "@mui/material/Divider"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import type { HttpTypes } from "@medusajs/types"
import { useTranslations } from "next-intl"
import { useEffect, useEffectEvent, useRef, useState } from "react"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { blueSnapSdkUrl, type BlueSnapSession, type BlueSnapToken } from "@/lib/bluesnap"
import { sdk } from "@/lib/medusa/sdk"
import { useMoney } from "@/lib/money"
import { brand } from "@/theme/tokens"

type FieldId = "ccn" | "exp" | "cvv"
type SubmitResult = {
  error?: { errorCode?: string; errorDescription?: string; tagId?: string }[]
  cardData?: { ccType?: string; last4Digits?: string }
  threeDSecure?: { authResult?: string; threeDSecureReferenceId?: string }
}
type BlueSnapSdk = {
  hostedPaymentFieldsCreate: (options: Record<string, unknown>) => void
  hostedPaymentFieldsSubmitData: (callback: (result: SubmitResult) => void, threeDSecure?: Record<string, unknown>) => void
  walletButtonSetup?: (options: Record<string, unknown>) => void
}
declare global {
  interface Window {
    bluesnap?: BlueSnapSdk
  }
}

const FIELDS: { id: FieldId; label: string }[] = [
  { id: "ccn", label: "Card number" },
  { id: "exp", label: "Expiry (MM / YY)" },
  { id: "cvv", label: "Security code" },
]
const PASSED_3DS = new Set(["AUTHENTICATION_SUCCEEDED", "AUTHENTICATION_BYPASSED", "AUTHENTICATION_UNAVAILABLE"])

/** Loads BlueSnap's library once per page (sandbox and live are separate files). */
function loadSdk(url: string) {
  return new Promise<BlueSnapSdk>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-bluesnap-sdk="${url}"]`)
    if (existing && window.bluesnap) return resolve(window.bluesnap)
    const script = existing ?? document.createElement("script")
    const timer = setTimeout(() => reject(new Error("timeout")), 20000)
    script.addEventListener("load", () => {
      clearTimeout(timer)
      if (window.bluesnap) resolve(window.bluesnap)
      else reject(new Error("missing"))
    })
    script.addEventListener("error", () => {
      clearTimeout(timer)
      script.remove()
      reject(new Error("failed"))
    })
    if (!existing) {
      script.src = url
      script.async = true
      script.dataset.bluesnapSdk = url
      document.head.appendChild(script)
    }
  })
}

async function paymentToken(cartId: string) {
  const { token } = await sdk.client.fetch<{ token: string }>(
    `/store/carts/${encodeURIComponent(cartId)}/bluesnap-token`,
    { method: "POST", cache: "no-store" },
  )
  if (typeof token !== "string" || !token) throw new Error("missing token")
  return token
}

/**
 * The card form: BlueSnap's secure fields sit in this page, so card numbers go straight to BlueSnap,
 * never through our servers. With wallets on, an Apple Pay (Safari) or Google Pay button shows above.
 * Either way the order is placed with BlueSnap's one-time token, for the total the shopper sees.
 */
export default function BlueSnapPaymentForm({
  cart,
  session,
  busy,
  onToken,
}: {
  cart: HttpTypes.StoreCart
  session: BlueSnapSession
  busy: boolean
  onToken: (token: BlueSnapToken) => Promise<boolean>
}) {
  const ct = useContentTranslator()
  const act = useTranslations("Actions")
  const money = useMoney()
  const [attempt, setAttempt] = useState(0)
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldId, boolean>>>({})
  const [error, setError] = useState<string | null>(null)
  const [processing, setProcessing] = useState(false)
  const [wallet, setWallet] = useState<"off" | "loading" | "ready">(session.wallets ? "loading" : "off")
  const cardToken = useRef("")
  const sending = useRef(false)
  // The card submission in progress (0: none). BlueSnap doesn't answer a submit while a field is
  // invalid, only flags the field, so a field error ends the attempt instead of leaving it spinning.
  const cardAttempt = useRef(0)
  const attempts = useRef(0)
  const amountLabel = money(session.amount, session.currency)
  const address = cart.shipping_address

  const sendToken = useEffectEvent((token: BlueSnapToken) => onToken(token))
  const stopCardAttempt = useEffectEvent((message: string) => {
    if (!cardAttempt.current) return
    cardAttempt.current = 0
    sending.current = false
    setProcessing(false)
    setError(message)
  })

  useEffect(() => {
    let active = true
    const fail = (message: string) => {
      if (!active) return
      setReady(false)
      setLoadError(message)
    }
    ;(async () => {
      try {
        const [sdkLib, token, walletToken] = await Promise.all([
          loadSdk(blueSnapSdkUrl(session.sandbox)),
          paymentToken(cart.id),
          session.wallets ? paymentToken(cart.id).catch(() => "") : Promise.resolve(""),
        ])
        if (!active) return
        cardToken.current = token
        sdkLib.hostedPaymentFieldsCreate({
          token,
          ...(session.threeDSecure ? { "3DS": true } : {}),
          ccnPlaceHolder: "1234 5678 9012 3456",
          expPlaceHolder: "MM / YY",
          cvvPlaceHolder: "123",
          style: {
            input: { "font-size": "16px", "font-family": "Arial, sans-serif", color: brand.blue850 },
            ".invalid": { color: brand.red600 },
          },
          onFieldEventHandler: {
            setupComplete: () => {
              if (!active) return
              setReady(true)
              setLoadError(null)
            },
            onError: (tagId: FieldId, errorCode: string) => {
              if (!active) return
              // 14040 / 14041: the one-time token expired (it lasts an hour); fetch a new one.
              if (errorCode === "14040" || errorCode === "14041") {
                stopCardAttempt("Your secure card form expired. Reload it to continue.")
                fail("Your secure card form expired. Reload it to continue.")
                return
              }
              setFieldErrors((value) => ({ ...value, [tagId]: true }))
              stopCardAttempt("Check the card details marked in red.")
            },
            onValid: (tagId: FieldId) => {
              if (active) setFieldErrors((value) => ({ ...value, [tagId]: false }))
            },
          },
        })
        if (walletToken && sdkLib.walletButtonSetup) {
          sdkLib.walletButtonSetup({
            token: walletToken,
            applePay: true,
            googlePay: true,
            paymentData: {
              currencyCode: session.currency,
              countryCode: session.merchantCountry,
              total: { label: session.displayName, amount: session.amount.toFixed(2) },
            },
            onEvent: {
              paymentAuthorized: async (success: () => void, failure: (message?: string) => void) => {
                if (sending.current) return failure()
                sending.current = true
                try {
                  const placed = await sendToken({ pf_token: walletToken, payment_method: "wallet" })
                  if (placed) success()
                  else failure()
                } catch {
                  failure()
                } finally {
                  sending.current = false
                }
              },
              // Code 40: no Apple Pay or Google Pay on this device or browser, so no button is shown.
              error: () => {
                if (active) setWallet("off")
              },
              warning: () => undefined,
            },
          })
          if (active) setWallet("ready")
        } else if (active) setWallet("off")
      } catch {
        fail("The secure card form could not load. Check your connection, then reload it.")
        if (active) setWallet("off")
      }
    })()
    return () => {
      active = false
    }
  }, [cart.id, session.sandbox, session.wallets, session.threeDSecure, session.currency, session.amount, session.displayName, session.merchantCountry, attempt])

  const submit = () => {
    const sdkLib = window.bluesnap
    if (!sdkLib || !ready || busy || processing || sending.current) return
    sending.current = true
    const attempt = ++attempts.current
    cardAttempt.current = attempt
    setProcessing(true)
    setError(null)
    const done = () => {
      if (cardAttempt.current !== attempt) return
      cardAttempt.current = 0
      sending.current = false
      setProcessing(false)
    }
    const threeDSecure = session.threeDSecure
      ? {
          amount: session.amount,
          currency: session.currency,
          email: cart.email ?? undefined,
          billingFirstName: address?.first_name ?? undefined,
          billingLastName: address?.last_name ?? undefined,
          billingCountry: address?.country_code?.toUpperCase(),
          billingCity: address?.city ?? undefined,
          billingAddress: address?.address_1 ?? undefined,
          billingZip: address?.postal_code ?? undefined,
        }
      : undefined
    try {
      sdkLib.hostedPaymentFieldsSubmitData(async (result) => {
        // An attempt already ended by a field error: the shopper fixes the field and pays again.
        if (cardAttempt.current !== attempt) return
        if (result.error?.length) {
          setFieldErrors((value) => {
            const next = { ...value }
            for (const item of result.error ?? []) if (item.tagId) next[item.tagId as FieldId] = true
            return next
          })
          const expired = result.error.some((item) => ["14040", "14041"].includes(String(item.errorCode)))
          setError(
            expired
              ? "Your secure card form expired. Reload it to continue."
              : "Check the card details marked in red.",
          )
          done()
          return
        }
        if (session.threeDSecure && !PASSED_3DS.has(result.threeDSecure?.authResult ?? "")) {
          setError("Your bank couldn't confirm this card. Try again or use another card.")
          done()
          return
        }
        try {
          await onToken({
            pf_token: cardToken.current,
            payment_method: "card",
            card_brand: result.cardData?.ccType?.slice(0, 40),
            card_last4: result.cardData?.last4Digits?.slice(-4),
            ...(result.threeDSecure?.threeDSecureReferenceId
              ? { three_ds_reference_id: result.threeDSecure.threeDSecureReferenceId }
              : {}),
          })
        } finally {
          done()
        }
      }, threeDSecure)
    } catch {
      setError("The secure card form could not start. Reload it and try again.")
      done()
    }
  }

  const locked = busy || processing
  const field = (id: FieldId, label: string) => (
    <Box key={id} sx={{ flex: id === "ccn" ? "1 1 100%" : "1 1 140px", minWidth: 0 }}>
      <Typography id={`bluesnap-label-${id}`} variant="body2" sx={{ mb: 0.75, fontWeight: 600 }}>
        {ct(label)}
      </Typography>
      <Box
        data-bluesnap={id}
        aria-labelledby={`bluesnap-label-${id}`}
        sx={{
          height: 48,
          px: 1.5,
          display: "flex",
          alignItems: "center",
          border: "1px solid",
          borderColor: fieldErrors[id] ? "error.main" : "divider",
          borderRadius: 1.5,
          bgcolor: brand.white,
          overflow: "hidden",
          "& iframe": { display: "block", width: "100%", height: "40px !important", border: 0 },
        }}
      />
      {fieldErrors[id] ? (
        <Typography variant="caption" color="error">
          {ct("Check this field.")}
        </Typography>
      ) : null}
    </Box>
  )

  return (
    <Stack spacing={2} sx={{ mt: 3 }}>
      <Typography variant="h6">{ct("Secure payment details")}</Typography>
      {session.sandbox ? (
        <Alert severity="warning">{ct("Test mode: use BlueSnap sandbox test cards only. No real money is taken.")}</Alert>
      ) : null}

      {wallet !== "off" ? (
        <Box>
          <Box data-bluesnap="walletButton" sx={{ minHeight: wallet === "ready" ? 48 : 0, "& iframe": { border: 0 } }} />
          <Divider sx={{ mt: 2, color: "text.secondary", fontSize: 13 }}>{ct("or pay by card")}</Divider>
        </Box>
      ) : null}

      <Typography variant="body2" color="text.secondary">
        {ct(
          session.automaticCapture
            ? "Your card is charged when you place the order. Card details go straight to BlueSnap, our payment provider."
            : "Your card is authorized now and charged when your order ships. Card details go straight to BlueSnap, our payment provider.",
        )}
      </Typography>

      <Box
        aria-busy={!ready}
        sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, pointerEvents: locked ? "none" : "auto" }}
      >
        {FIELDS.map((item) => field(item.id, item.label))}
      </Box>

      {loadError ? (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              onClick={() => {
                setLoadError(null)
                setReady(false)
                setFieldErrors({})
                setWallet(session.wallets ? "loading" : "off")
                setAttempt((value) => value + 1)
              }}
            >
              {act("refresh")}
            </Button>
          }
        >
          {ct(loadError)}
        </Alert>
      ) : null}
      {error ? <Alert severity="error">{ct(error)}</Alert> : null}

      <Button
        variant="contained"
        size="large"
        data-bluesnap="submitButton"
        disabled={!ready || locked}
        onClick={submit}
        startIcon={!ready || locked ? <CircularProgress size={16} color="inherit" /> : undefined}
        sx={{ minWidth: { xs: 0, sm: 260 }, width: { xs: "100%", sm: "auto" }, alignSelf: "flex-start" }}
      >
        {ct(
          locked
            ? act("processingSecurely")
            : !ready
              ? act("loadingFields")
              : session.automaticCapture
                ? act("orderAmount", { action: act("placeOrder"), amount: amountLabel })
                : act("authorizeOrder", { action: act("authorizeCard"), amount: amountLabel }),
        )}
      </Button>
    </Stack>
  )
}
