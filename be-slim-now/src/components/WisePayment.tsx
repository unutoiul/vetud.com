"use client"

import { CheckCircleFilled, CheckOutlined, CloudUploadOutlined, CopyOutlined, ExportOutlined } from "@ant-design/icons"
import { Alert, Button, Flex, Spin } from "antd"
import { useRef, useState, type CSSProperties, type DragEvent } from "react"
import { WISE } from "@/config/site"
import { format } from "@/i18n/format"
import { colors, fonts } from "@/theme/tokens"
import { useMessages } from "./MessagesProvider"

/**
 * Paying with the owner's Wise link (owner, 2026-12-23), on the order page: the QR code and link, the
 * amount and the order number as reference, then the buyer uploads the receipt. Only the QR code and
 * the link are shown, never the owner's name. The shop's server keeps the receipt and emails it to the
 * owner, who checks Wise before shipping.
 */

export type Receipt = { id: string; file_name: string; uploaded_at: string }

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "image/heif", "application/pdf"]
/** What a Vercel function accepts is 4.5 MB (see lib/receipts.ts). */
const MAX_BYTES = 4 * 1024 * 1024
/** Phone photos above this are shrunk first: a receipt only has to be readable. */
const SHRINK_ABOVE = 1.5 * 1024 * 1024

async function shrinkPhoto(file: File): Promise<File> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size <= SHRINK_ABOVE) return file
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85))
    if (!blob || blob.size >= file.size) return file
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" })
  } catch {
    return file
  }
}

const label: CSSProperties = { display: "block", fontSize: 13, color: colors.muted }

function CopyValue({ name, value, mono = false }: { name: string; value: string; mono?: boolean }) {
  const t = useMessages().pay
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard blocked: the value is on screen to copy by hand.
    }
  }
  return (
    <div style={{ minWidth: 0, textAlign: "left" }}>
      <span style={label}>{name}</span>
      <Flex align="center" gap={4}>
        <span
          style={{
            fontFamily: mono ? fonts.mono : fonts.display,
            fontSize: 22,
            fontWeight: 700,
            color: colors.wiseForest,
            overflowWrap: "anywhere",
          }}
        >
          {value}
        </span>
        <Button
          type="text"
          size="small"
          onClick={() => void copy()}
          icon={copied ? <CheckOutlined /> : <CopyOutlined />}
          aria-label={`${copied ? t.copied : t.copy} ${name}`}
          style={{ color: colors.wiseForest }}
        >
          {copied ? t.copied : t.copy}
        </Button>
      </Flex>
    </div>
  )
}

function Steps({ done }: { done: boolean }) {
  const t = useMessages().pay
  return (
    <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "grid", gap: 10, textAlign: "left" }}>
      {[t.wiseStep1, t.wiseStep2, t.wiseStep3].map((text, index) => (
        <li key={text} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
          <span
            aria-hidden
            style={{
              width: 24,
              height: 24,
              flexShrink: 0,
              borderRadius: "50%",
              display: "grid",
              placeItems: "center",
              fontSize: 13,
              fontWeight: 700,
              background: done ? colors.wiseForest : colors.wiseBright,
              color: done ? colors.wiseBright : colors.wiseForest,
            }}
          >
            {done ? "✓" : index + 1}
          </span>
          <span style={{ fontSize: 14, lineHeight: 1.5, paddingTop: 2 }}>{text}</span>
        </li>
      ))}
    </ol>
  )
}

function ReceiptUpload({
  api,
  receipts,
  onUploaded,
}: {
  api: string
  receipts: Receipt[]
  onUploaded: (receipts: Receipt[]) => void
}) {
  const t = useMessages().pay
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const send = async (picked: File | undefined) => {
    if (!picked || busy) return
    setError(null)
    if (picked.type && !TYPES.includes(picked.type)) return setError(t.receiptBadType)
    setBusy(true)
    try {
      const file = await shrinkPhoto(picked)
      if (file.size > MAX_BYTES) return setError(t.receiptTooBig)
      const body = new FormData()
      body.append("file", file)
      const res = await fetch(api, { method: "POST", body }).catch(() => null)
      const data = (await res?.json().catch(() => null)) as { receipts?: Receipt[]; error?: string } | null
      if (res?.ok && data?.receipts) {
        setAdding(false)
        onUploaded(data.receipts)
        return
      }
      setError(
        data?.error === "bad_type"
          ? t.receiptBadType
          : data?.error === "too_big"
            ? t.receiptTooBig
            : data?.error === "refused"
              ? t.receiptRefused
              : t.receiptFailed,
      )
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ""
    }
  }

  if (receipts.length && !adding)
    return (
      <div style={{ textAlign: "left" }}>
        <Alert type="success" showIcon icon={<CheckCircleFilled />} title={t.receiptDone} />
        <ul style={{ margin: "10px 0 0", padding: 0, listStyle: "none", color: colors.muted, fontSize: 13 }}>
          {receipts.map((receipt) => (
            <li key={receipt.id} style={{ overflowWrap: "anywhere" }}>
              ✓ {receipt.file_name}
            </li>
          ))}
        </ul>
        {receipts.length < 5 && (
          <Button type="link" onClick={() => setAdding(true)} style={{ padding: 0, marginTop: 4 }}>
            {t.receiptAnother}
          </Button>
        )}
      </div>
    )

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    void send(event.dataTransfer.files?.[0])
  }

  return (
    <div>
      <label
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 6,
          padding: "24px 20px",
          borderRadius: 14,
          border: `2px dashed ${dragging ? colors.wiseForest : colors.lineStrong}`,
          background: dragging ? colors.wiseWash : colors.white,
          cursor: busy ? "progress" : "pointer",
          transition: "border-color 120ms, background-color 120ms",
        }}
      >
        <input
          ref={input}
          type="file"
          accept="image/*,application/pdf"
          disabled={busy}
          onChange={(event) => void send(event.target.files?.[0])}
          style={{ position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden" }}
        />
        {busy ? (
          <Spin />
        ) : (
          <CloudUploadOutlined style={{ fontSize: 30, color: colors.wiseForest }} aria-hidden />
        )}
        <span style={{ fontWeight: 700 }}>{busy ? t.receiptUploading : t.receiptDrop}</span>
        <span style={{ fontSize: 13, color: colors.muted }}>{t.receiptHint}</span>
      </label>
      {error && <Alert type="error" showIcon title={error} style={{ marginTop: 12, textAlign: "left" }} />}
      {adding && (
        <Button type="link" onClick={() => setAdding(false)} style={{ padding: 0, marginTop: 4 }}>
          {t.cancel}
        </Button>
      )}
    </div>
  )
}

/** The whole Wise step: QR code, amount and reference, the Wise button, then the receipt upload. */
export default function WisePayment({
  orderNumber,
  price,
  receiptApi,
  initialReceipts,
}: {
  orderNumber: string
  /** The total, formatted for the buyer's country. */
  price: string
  /** /api/payments/<number>/receipt?key=… */
  receiptApi: string
  initialReceipts: Receipt[]
}) {
  const t = useMessages().pay
  const [receipts, setReceipts] = useState(initialReceipts)

  return (
    <div
      style={{
        border: `1px solid ${colors.wiseLine}`,
        borderRadius: 16,
        overflow: "hidden",
        textAlign: "left",
      }}
    >
      <Flex
        align="center"
        justify="space-between"
        gap={12}
        style={{ padding: "14px 18px", background: colors.wiseWash, borderBottom: `1px solid ${colors.wiseLine}` }}
      >
        <Flex align="center" gap={10}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a 1.5 KB SVG */}
          <img src={WISE.logo} alt="Wise" width={70} height={16} style={{ display: "block" }} />
          <span style={{ fontWeight: 700, color: colors.wiseForest }}>{t.wiseHeading}</span>
        </Flex>
        <span style={{ fontSize: 13, color: colors.wiseForest }}>{t.wiseReserved}</span>
      </Flex>

      <div style={{ padding: "20px clamp(16px, 5vw, 24px) 24px" }}>
        <Flex vertical align="center" gap={8}>
          <a
            href={WISE.payUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              display: "block",
              padding: 10,
              lineHeight: 0,
              borderRadius: 14,
              background: colors.white,
              border: `1px solid ${colors.wiseLine}`,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- an 8 KB SVG */}
            <img src={WISE.qr} alt={t.wiseQrAlt} width={196} height={196} style={{ display: "block" }} />
          </a>
          <a
            href={WISE.payUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{ fontFamily: fonts.mono, fontSize: 13, color: colors.wiseForest, overflowWrap: "anywhere" }}
          >
            {WISE.label}
          </a>
        </Flex>

        <Flex wrap gap={20} justify="space-between" style={{ margin: "20px 0" }}>
          <CopyValue name={t.wiseAmount} value={price} />
          <CopyValue name={t.wiseReference} value={orderNumber} mono />
        </Flex>

        <Steps done={receipts.length > 0} />

        <Button
          size="large"
          block
          href={WISE.payUrl}
          target="_blank"
          rel="noopener noreferrer"
          icon={<ExportOutlined />}
          iconPlacement="end"
          style={{
            marginTop: 20,
            height: 54,
            fontSize: 17,
            fontWeight: 700,
            borderRadius: 999,
            border: "none",
            background: colors.wiseBright,
            color: colors.wiseForest,
          }}
        >
          {format(t.wiseButton, { total: price })}
        </Button>

        <div style={{ marginTop: 24, paddingTop: 20, borderTop: `1px solid ${colors.line}` }}>
          <span style={{ display: "block", fontWeight: 600, marginBottom: 10 }}>{t.receiptTitle}</span>
          <ReceiptUpload api={receiptApi} receipts={receipts} onUploaded={setReceipts} />
        </div>
      </div>
    </div>
  )
}
