"use client"

import Alert from "@mui/material/Alert"
import Box from "@mui/material/Box"
import Button from "@mui/material/Button"
import CircularProgress from "@mui/material/CircularProgress"
import Paper from "@mui/material/Paper"
import Skeleton from "@mui/material/Skeleton"
import Stack from "@mui/material/Stack"
import SvgIcon, { type SvgIconProps } from "@mui/material/SvgIcon"
import Typography from "@mui/material/Typography"
import { useEffect, useRef, useState, type DragEvent } from "react"
import { useLocale } from "next-intl"
import { ArrowUpRightIcon, CheckCircleIcon, CheckIcon, DocumentIcon } from "@/components/brand/Icon"
import { visuallyHidden } from "@/components/common/visually-hidden"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { PAYMENT_BANK_DETAILS, WISE } from "@/lib/config"
import { sdk } from "@/lib/medusa/sdk"
import { useMoney } from "@/lib/money"
import { brand } from "@/theme/tokens"

/**
 * Paying by Wise (owner, 2026-12-23), the shop's bank-transfer option: the QR code and link, the
 * amount and the order number as reference, then the buyer uploads the receipt. Only the QR code and
 * the link are shown, never the owner's name. A receipt doesn't mark the order paid: the owner checks
 * Wise first (Admin > Orders, Payment receipts).
 */

const MONO = "var(--font-dm-mono), monospace"

function CopyIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
      <path fill="none" d="M9 9h11v11H9V9Zm-5 6V4h11" strokeLinecap="round" strokeLinejoin="round" />
    </SvgIcon>
  )
}

function UploadIcon(props: SvgIconProps) {
  return (
    <SvgIcon {...props} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
      <path fill="none" d="M12 16V4m-5 5 5-5 5 5M4 15v5h16v-5" strokeLinecap="round" strokeLinejoin="round" />
    </SvgIcon>
  )
}

/** The Wise wordmark, for "we accept Wise" and the payment panel. */
export function WiseLogo({ height = 18 }: { height?: number }) {
  return (
    // A plain <img>: a 1.5 KB SVG gains nothing from next/image.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={WISE.logo} alt="Wise" width={Math.round((height * 105.5) / 24)} height={height} style={{ display: "block" }} />
  )
}

/** A value with a Copy button that says "Copied" for a moment. */
function CopyValue({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  const ct = useContentTranslator()
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard blocked (old browser, iframe): the value is on screen to copy by hand.
    }
  }
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="body2" sx={{ color: "text.secondary", fontSize: 13 }}>
        {ct(label)}
      </Typography>
      <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
        <Typography
          sx={{
            fontSize: { xs: 22, sm: 24 },
            fontWeight: 700,
            color: brand.wiseForest,
            fontFamily: mono ? MONO : undefined,
            overflowWrap: "anywhere",
          }}
        >
          {value}
        </Typography>
        <Button
          size="small"
          onClick={() => void copy()}
          startIcon={copied ? <CheckCircleIcon sx={{ fontSize: 16 }} /> : <CopyIcon sx={{ fontSize: 16 }} />}
          aria-label={`${ct(copied ? "Copied" : "Copy")} ${ct(label).toLowerCase()}`}
          sx={{ minWidth: 0, px: 1, color: brand.wiseForest, flexShrink: 0 }}
        >
          {ct(copied ? "Copied" : "Copy")}
        </Button>
      </Stack>
    </Box>
  )
}

/** The QR code, with the link written under it for anyone reading on the phone that would scan it. */
function WiseQr({ size = 200 }: { size?: number }) {
  const ct = useContentTranslator()
  return (
    <Stack spacing={1.25} sx={{ alignItems: "center" }}>
      <Box
        component="a"
        href={WISE.payUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={ct("Open Wise to pay")}
        sx={{
          display: "block",
          p: 1.25,
          bgcolor: "background.paper",
          borderRadius: 3,
          border: "1px solid",
          borderColor: brand.wiseLine,
          boxShadow: `0 6px 20px ${brand.navyA06}`,
          lineHeight: 0,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={WISE.qr} alt={ct("Wise payment QR code")} width={size} height={size} style={{ display: "block" }} />
      </Box>
      <Typography
        component="a"
        href={WISE.payUrl}
        target="_blank"
        rel="noopener noreferrer"
        sx={{
          fontFamily: MONO,
          fontSize: 13,
          color: brand.wiseForest,
          textDecoration: "underline",
          textUnderlineOffset: 3,
          overflowWrap: "anywhere",
          textAlign: "center",
        }}
      >
        {WISE.label}
      </Typography>
    </Stack>
  )
}

/** The bright-green Wise button (Wise's own colours, so buyers recognise where it goes). */
function PayWithWiseButton({ label }: { label: string }) {
  return (
    <Button
      component="a"
      href={WISE.payUrl}
      target="_blank"
      rel="noopener noreferrer"
      size="large"
      endIcon={<ArrowUpRightIcon />}
      sx={{
        bgcolor: brand.wiseBright,
        color: brand.wiseForest,
        borderRadius: 999,
        px: 3,
        fontWeight: 700,
        width: { xs: "100%", sm: "auto" },
        "&:hover": { bgcolor: brand.wiseBrightDark },
      }}
    >
      {label}
    </Button>
  )
}

/** The three steps, numbered; `current` highlights where the buyer is. */
function Steps({ current }: { current: 1 | 2 | 3 | 4 }) {
  const ct = useContentTranslator()
  const steps = [
    "Scan the QR code or open the link, and pay the amount due with Wise.",
    "Put your order number in the payment reference.",
    "Upload a screenshot or PDF of your receipt below.",
  ]
  return (
    <Stack component="ol" spacing={1.25} sx={{ m: 0, p: 0, listStyle: "none" }}>
      {steps.map((text, index) => {
        const done = index + 1 < current
        return (
          <Stack component="li" key={text} direction="row" spacing={1.25} sx={{ alignItems: "flex-start" }}>
            <Box
              aria-hidden
              sx={{
                width: 24,
                height: 24,
                flexShrink: 0,
                borderRadius: "50%",
                display: "grid",
                placeItems: "center",
                fontSize: 13,
                fontWeight: 700,
                bgcolor: done ? brand.wiseForest : brand.wiseBright,
                color: done ? brand.wiseBright : brand.wiseForest,
              }}
            >
              {done ? "✓" : index + 1}
            </Box>
            <Typography variant="body2" sx={{ color: "text.primary", pt: "2px" }}>
              {ct(text)}
            </Typography>
          </Stack>
        )
      })}
    </Stack>
  )
}

/**
 * Checkout, when Wise / bank transfer is chosen: what happens after placing the order, with the QR
 * code already visible. The reference (the order number) only exists once the order is placed.
 */
export function WiseCheckoutNote() {
  const ct = useContentTranslator()
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      spacing={2.5}
      sx={{
        mt: 1.5,
        p: 2,
        borderRadius: 2,
        bgcolor: brand.wiseWash,
        border: "1px solid",
        borderColor: brand.wiseLine,
        alignItems: { xs: "flex-start", sm: "center" },
      }}
    >
      <Box sx={{ flexShrink: 0, alignSelf: { xs: "center", sm: "auto" } }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={WISE.qr} alt={ct("Wise payment QR code")} width={112} height={112} style={{ display: "block", borderRadius: 8 }} />
      </Box>
      <Box>
        <Typography sx={{ fontWeight: 700, color: brand.wiseForest, mb: 0.75 }}>
          {ct("Place your order first, then pay with Wise.")}
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {ct(
            "Your order number is the payment reference. After you order, you'll see the amount, this QR code and the Wise link, and you can upload your receipt there or from the order email.",
          )}
        </Typography>
      </Box>
    </Stack>
  )
}

type Receipt = { id: string; file_name: string; uploaded_at: string }
export type ReceiptProof = { key?: string; email?: string }

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"]
const MAX_BYTES = 8 * 1024 * 1024
/** Phone photos above this are shrunk before upload: a receipt only needs to be readable. */
const SHRINK_ABOVE = 2.5 * 1024 * 1024

async function shrinkPhoto(file: File): Promise<Blob> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size <= SHRINK_ABOVE) return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 2200 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85))
    return blob && blob.size < file.size ? blob : file
  } catch {
    return file
  }
}

function toBase64(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

/** The browser got no answer at all (offline, or the shop restarting): Chrome, Firefox and Safari word it differently. */
function isNetworkError(error: unknown) {
  const message = error && typeof error === "object" && "message" in error ? String(error.message) : ""
  return /failed to fetch|networkerror|load failed|network request failed/i.test(message)
}

function errorText(error: unknown) {
  if (isNetworkError(error)) return "We couldn't reach the shop just now. Check your connection and try again in a minute."
  if (error && typeof error === "object" && "message" in error) return String((error as { message: unknown }).message)
  return "The upload didn't go through. Please try again."
}

/** Drop a file or pick one (on phones: take a photo or choose a screenshot). */
function ReceiptUpload({
  orderId,
  proof,
  receipts,
  onUploaded,
}: {
  orderId: string
  proof: ReceiptProof
  receipts: Receipt[]
  onUploaded: (receipts: Receipt[]) => void
}) {
  const ct = useContentTranslator()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const send = async (file: File | undefined) => {
    if (!file || busy) return
    setError(null)
    if (file.type && !TYPES.includes(file.type))
      return setError(ct("Upload a photo or screenshot (JPG, PNG, WEBP, HEIC) or a PDF of your receipt."))
    setBusy(true)
    try {
      const blob = await shrinkPhoto(file)
      if (blob.size > MAX_BYTES) throw new Error(ct("The file is larger than 8 MB. Send a screenshot instead."))
      const data = await toBase64(blob)
      const upload = () =>
        sdk.client.fetch<{ receipts: Receipt[] }>("/store/payment-receipts", {
          method: "POST",
          body: { order_id: orderId, ...proof, file_name: file.name || "receipt", data },
        })
      // One quiet second try when the connection drops, before the buyer sees an error.
      const { receipts: saved } = await upload().catch(async (failure: unknown) => {
        if (!isNetworkError(failure)) throw failure
        await new Promise((resolve) => setTimeout(resolve, 3000))
        return upload()
      })
      setAdding(false)
      onUploaded(saved)
    } catch (failure) {
      setError(ct(errorText(failure)))
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ""
    }
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    void send(event.dataTransfer.files?.[0])
  }

  if (receipts.length && !adding)
    return <ReceiptReceived receipts={receipts} canAdd={receipts.length < 5} onAdd={() => setAdding(true)} />

  return (
    <Box>
      <Box
        component="label"
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 1,
          px: 3,
          py: 3.5,
          textAlign: "center",
          cursor: busy ? "progress" : "pointer",
          borderRadius: 3,
          border: "2px dashed",
          borderColor: dragging ? brand.wiseForest : brand.lineStrong,
          bgcolor: dragging ? brand.wiseWash : "background.paper",
          transition: "border-color 120ms, background-color 120ms",
          "&:hover": { borderColor: brand.wiseForest },
          "&:focus-within": { outline: "3px solid", outlineColor: brand.wiseBright, outlineOffset: 2 },
        }}
      >
        <Box
          component="input"
          ref={input}
          type="file"
          accept="image/*,application/pdf"
          disabled={busy}
          onChange={(event) => void send((event.target as HTMLInputElement).files?.[0])}
          sx={visuallyHidden}
        />
        {busy ? (
          <CircularProgress size={28} sx={{ color: brand.wiseForest }} />
        ) : (
          <UploadIcon sx={{ fontSize: 30, color: brand.wiseForest }} />
        )}
        <Typography sx={{ fontWeight: 700 }}>
          {ct(busy ? "Uploading your receipt…" : "Upload your receipt")}
        </Typography>
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {ct("Tap to choose a screenshot, photo or PDF, or drop it here. Up to 8 MB.")}
        </Typography>
      </Box>
      {error ? (
        <Alert severity="error" sx={{ mt: 1.5 }}>
          {error}
        </Alert>
      ) : null}
      {adding ? (
        <Button size="small" onClick={() => setAdding(false)} sx={{ mt: 1.5, color: "text.secondary" }}>
          {ct("Cancel")}
        </Button>
      ) : null}
    </Box>
  )
}

/** "Sent 23 Dec, 05:28" in the buyer's language; empty when the date can't be read. */
function sentAt(iso: string, locale: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
}

/**
 * After a receipt is sent: a Wise-green confirmation card, each file sent as its own row with the
 * time, and a way to add another (a second page, a corrected screenshot). Up to 5 files.
 */
function ReceiptReceived({ receipts, canAdd, onAdd }: { receipts: Receipt[]; canAdd: boolean; onAdd: () => void }) {
  const ct = useContentTranslator()
  const locale = useLocale()
  return (
    <Box
      role="status"
      sx={{
        p: { xs: 2, sm: 2.5 },
        borderRadius: 3,
        border: "1px solid",
        borderColor: brand.wiseLine,
        bgcolor: brand.wiseWash,
      }}
    >
      <Stack direction="row" spacing={1.75} sx={{ alignItems: "flex-start" }}>
        <Box
          aria-hidden
          sx={{
            width: 40,
            height: 40,
            flexShrink: 0,
            borderRadius: "50%",
            display: "grid",
            placeItems: "center",
            bgcolor: brand.wiseBright,
            color: brand.wiseForest,
          }}
        >
          <CheckIcon sx={{ fontSize: 22 }} />
        </Box>
        <Box sx={{ minWidth: 0, pt: 0.25 }}>
          <Typography sx={{ fontWeight: 700, color: brand.wiseForest }}>
            {ct(receipts.length > 1 ? "Receipts received" : "Receipt received")}
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.25 }}>
            {ct("We'll check the payment in Wise and email you as soon as it's confirmed. Nothing else to do for now.")}
          </Typography>
        </Box>
      </Stack>

      <Stack component="ul" spacing={1} sx={{ listStyle: "none", m: 0, p: 0, mt: 2 }}>
        {receipts.map((receipt) => (
          <Stack
            component="li"
            key={receipt.id}
            direction="row"
            spacing={1.25}
            sx={{
              alignItems: "center",
              minWidth: 0,
              px: 1.5,
              py: 1.25,
              borderRadius: 2,
              border: "1px solid",
              borderColor: brand.wiseLine,
              bgcolor: "background.paper",
            }}
          >
            <DocumentIcon sx={{ fontSize: 20, color: brand.wiseForest, flexShrink: 0 }} />
            <Typography variant="body2" noWrap title={receipt.file_name} sx={{ flex: 1, minWidth: 0, fontWeight: 600 }}>
              {receipt.file_name}
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary", fontSize: 13, flexShrink: 0 }}>
              {sentAt(receipt.uploaded_at, locale)}
            </Typography>
            <CheckCircleIcon aria-label={ct("Sent")} sx={{ fontSize: 18, color: brand.green675, flexShrink: 0 }} />
          </Stack>
        ))}
      </Stack>

      {canAdd ? (
        <Button
          variant="outlined"
          size="small"
          onClick={onAdd}
          startIcon={<UploadIcon sx={{ fontSize: 16 }} />}
          sx={{
            mt: 2,
            color: brand.wiseForest,
            borderColor: brand.wiseLine,
            bgcolor: "background.paper",
            "&:hover": { borderColor: brand.wiseForest, bgcolor: "background.paper" },
          }}
        >
          {ct("Send another file")}
        </Button>
      ) : null}
    </Box>
  )
}

type PanelOrder = { id: string; number: string; total: number; currency_code: string }

/**
 * After ordering (confirmation page, and the receipt page the order email links to): pay with
 * Wise, then upload the receipt. Loads the receipts already sent, so a reload shows "received".
 */
export function WisePaymentPanel({
  order,
  proof,
  initialReceipts,
}: {
  order: PanelOrder
  proof: ReceiptProof
  initialReceipts?: Receipt[]
}) {
  const ct = useContentTranslator()
  const money = useMoney()
  const [loaded, setLoaded] = useState<{ id: string; receipts: Receipt[] } | null>(
    initialReceipts ? { id: order.id, receipts: initialReceipts } : null,
  )
  const proofKey = `${proof.key ?? ""}|${proof.email ?? ""}`

  useEffect(() => {
    if (initialReceipts) return
    let cancelled = false
    const [key, email] = proofKey.split("|")
    sdk.client
      .fetch<{ receipts: Receipt[] }>("/store/payment-receipts/order", {
        method: "POST",
        body: { order_id: order.id, ...(key ? { key } : {}), ...(email ? { email } : {}) },
      })
      .then(({ receipts }) => !cancelled && setLoaded({ id: order.id, receipts }))
      .catch(() => !cancelled && setLoaded({ id: order.id, receipts: [] }))
    return () => {
      cancelled = true
    }
  }, [order.id, proofKey, initialReceipts])

  const receipts = loaded?.id === order.id ? loaded.receipts : null
  const amount = money(order.total, order.currency_code)
  const bankLines = PAYMENT_BANK_DETAILS ? PAYMENT_BANK_DETAILS.split("|").map((line) => line.trim()) : []

  return (
    <Paper
      variant="outlined"
      sx={{ borderRadius: 3, borderColor: brand.wiseLine, overflow: "hidden", mb: 4, bgcolor: "background.paper" }}
    >
      <Stack
        direction="row"
        sx={{
          px: { xs: 2.5, md: 3.5 },
          py: 2,
          bgcolor: brand.wiseWash,
          borderBottom: "1px solid",
          borderColor: brand.wiseLine,
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
        }}
      >
        <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
          <WiseLogo height={18} />
          <Typography sx={{ fontWeight: 700, color: brand.wiseForest }}>{ct("Pay with Wise")}</Typography>
        </Stack>
        <Typography variant="body2" sx={{ color: brand.wiseForest, display: { xs: "none", sm: "block" } }}>
          {ct("Your items are reserved")}
        </Typography>
      </Stack>

      <Box sx={{ p: { xs: 2.5, md: 3.5 } }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={{ xs: 3, sm: 4 }} sx={{ alignItems: "stretch" }}>
          <Box sx={{ display: "flex", justifyContent: "center", flexShrink: 0 }}>
            <WiseQr size={184} />
          </Box>
          <Stack spacing={2.5} sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" spacing={3} sx={{ flexWrap: "wrap", rowGap: 1.5 }}>
              <CopyValue label="Amount due" value={amount} />
              <CopyValue label="Payment reference" value={order.number} mono />
            </Stack>
            <Steps current={receipts?.length ? 4 : 1} />
            <Box>
              <PayWithWiseButton label={ct(`Pay ${amount} with Wise`)} />
            </Box>
          </Stack>
        </Stack>

        {bankLines.length ? (
          <Box sx={{ mt: 3, pt: 2, borderTop: "1px solid", borderColor: "divider" }}>
            <Typography variant="body2" sx={{ color: "text.secondary", mb: 0.5 }}>
              {ct("Or pay by bank transfer, with the same reference:")}
            </Typography>
            {bankLines.map((line) => (
              <Typography key={line} variant="body2" sx={{ fontFamily: MONO }}>
                {line}
              </Typography>
            ))}
          </Box>
        ) : null}

        <Box sx={{ mt: 3, pt: 3, borderTop: "1px solid", borderColor: "divider" }}>
          <Typography variant="eyebrow" sx={{ color: "secondary.main", display: "block", mb: 1.5 }}>
            {ct(receipts?.length ? "Your receipt" : "Already paid?")}
          </Typography>
          {receipts === null ? (
            <Skeleton variant="rounded" height={132} />
          ) : (
            <ReceiptUpload
              orderId={order.id}
              proof={proof}
              receipts={receipts}
              onUploaded={(next) => setLoaded({ id: order.id, receipts: next })}
            />
          )}
        </Box>
      </Box>
    </Paper>
  )
}
