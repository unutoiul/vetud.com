"use client"

import {
  CheckCircleFilled,
  ClockCircleFilled,
  CloseCircleFilled,
  LockFilled,
  LockOutlined,
  StopFilled,
} from "@ant-design/icons"
import { Alert, Button, Flex, Typography } from "antd"
import Image from "next/image"
import Link from "next/link"
import { useCallback, useEffect, useState, useSyncExternalStore, type ComponentType, type CSSProperties } from "react"
import { contactLinks } from "@/config/site"
import { format } from "@/i18n/format"
import type { OrderPaymentState } from "@/lib/payment"
import { colors, fonts, shadows } from "@/theme/tokens"
import { useCountry } from "./CountryProvider"
import { CONTACT_COLORS, ContactIcon } from "./icons/ContactIcon"
import { useMessages } from "./MessagesProvider"
import WisePayment, { type Receipt } from "./WisePayment"

/** Payment methods are brand names, the same in every language; "card" comes from the messages. */
const METHOD_NAMES: Record<string, string> = {
  apple_pay: "Apple Pay",
  google_pay: "Google Pay",
  paypal: "PayPal",
  revolut: "Revolut Pay",
  cartes_bancaires: "Cartes Bancaires",
  ideal: "iDEAL",
  bancontact: "Bancontact",
  eps: "EPS",
  blik: "BLIK",
  p24: "Przelewy24",
  multibanco: "Multibanco",
  mb_way: "MB WAY",
  // The shop's Amboss checkout (Bitcoin over Lightning), named as in the shop's own checkout.
  amboss: "Cash App · Bitcoin",
}

/** Paying with the owner's Wise link: shown on this page, no provider page to open (lib/payment.ts). */
const WISE = "wise"

const LOOK: Record<OrderPaymentState, { Icon: ComponentType<{ style?: CSSProperties }>; color: string }> = {
  unpaid: { Icon: LockFilled, color: colors.teal },
  pending: { Icon: ClockCircleFilled, color: colors.warning },
  failed: { Icon: CloseCircleFilled, color: colors.error },
  paid: { Icon: CheckCircleFilled, color: colors.success },
  closed: { Icon: StopFilled, color: colors.muted },
}

const POLL_MS = 5000
/** After this long without a result the page stops asking; opening it again starts over. */
const POLL_LIMIT_MS = 15 * 60 * 1000

const noSubscription = () => () => {}

export default function OrderPayment({
  orderNumber,
  orderKey,
  item,
  total,
  initialState,
  opened,
  methods,
  receipts,
}: {
  orderNumber: string
  orderKey: string
  item: string
  total: number
  initialState: OrderPaymentState
  /** Whether the payment page was opened before, so a result may be on its way. */
  opened: boolean
  /** What the buyer can pay with; empty when the provider's page decides, null when online payment is off. */
  methods: string[] | null
  /** The Wise receipts the buyer already sent. */
  receipts: Receipt[]
}) {
  const m = useMessages()
  const t = m.pay
  const { money } = useCountry()
  const price = money(total)
  const [state, setState] = useState(initialState)
  /** The method whose payment page is being opened ("" when there is no choice). */
  const [opening, setOpening] = useState<string | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const api = `/api/payments/${orderNumber}?${new URLSearchParams({ key: orderKey })}`

  // Apple Pay only works in browsers that have it.
  const applePay = useSyncExternalStore(
    noSubscription,
    () => "ApplePaySession" in window,
    () => false,
  )
  const choices = (methods ?? []).filter((method) => method !== "apple_pay" || applePay)
  // Wise is shown on this page: chosen from the list, or straight away when it's the only way to pay.
  const wiseOnly = choices.length === 1 && choices[0] === WISE
  const [wiseChosen, setWiseChosen] = useState(receipts.length > 0)
  const showWise = choices.includes(WISE) && (wiseOnly || wiseChosen)

  const pay = useCallback(
    async (method: string) => {
      setOpening(method)
      setUnavailable(false)
      const res = await fetch(api, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ method }),
      }).catch(() => null)
      const data = (await res?.json().catch(() => null)) as {
        checkoutUrl?: string
        state?: OrderPaymentState
      } | null
      if (data?.checkoutUrl) {
        // The button keeps spinning until the payment page replaces this one.
        window.location.assign(data.checkoutUrl)
        return
      }
      setOpening(null)
      if (data?.state) setState(data.state)
      else setUnavailable(true)
    },
    [api],
  )

  // Straight from the order form (#pay): go on to the payment page, unless there's a method to choose.
  // The mark is removed first, so coming back with the browser's Back button stays here.
  const onlyMethod = methods && methods.length <= 1 ? (methods[0] ?? "") : null
  useEffect(() => {
    if (window.location.hash !== "#pay") return
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search)
    if (initialState !== "unpaid" || onlyMethod === null || onlyMethod === WISE) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- starts the redirect the order form asked for
    void pay(onlyMethod)
  }, [initialState, onlyMethod, pay])

  // Coming back from the payment page with Back can show this page as it was left, still "opening".
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener("pageshow", onShow)
    return () => window.removeEventListener("pageshow", onShow)
  }, [])

  // A result can arrive a little after the buyer does.
  const waiting = opened && opening === null && (state === "pending" || state === "unpaid")
  useEffect(() => {
    if (!waiting) return
    const started = Date.now()
    const timer = setInterval(async () => {
      if (Date.now() - started > POLL_LIMIT_MS) return clearInterval(timer)
      if (document.hidden) return
      const res = await fetch(api).catch(() => null)
      const data = (await res?.json().catch(() => null)) as { state?: OrderPaymentState } | null
      if (data?.state) setState(data.state)
    }, POLL_MS)
    return () => clearInterval(timer)
  }, [waiting, api])

  const { Icon, color } = LOOK[state]
  const values = { orderNumber, total: price }
  const payable = state === "unpaid" || state === "pending" || state === "failed"
  const label = state === "unpaid" ? format(t.payButton, values) : state === "failed" ? t.tryAgain : t.continueButton
  const pickMethod = choices.length > 1 && state !== "pending"
  // The identity check is Collect&Exchange's (cards and local methods), not Amboss's or Wise's.
  const cardChoice = !choices.length || choices.some((method) => method !== "amboss" && method !== WISE)
  // Waiting for a Wise payment (the buyer's receipt is checked by hand) reads differently.
  const wiseWaiting = showWise && state === "unpaid"

  return (
    <main
      style={{
        minHeight: "100dvh",
        background: colors.aquaWash,
        padding: "32px 16px 64px",
        color: colors.navyInk,
      }}
    >
      <div style={{ maxWidth: 520, margin: "0 auto" }}>
        <Link href="/" aria-label={t.backToSite} style={{ display: "block", width: 200, margin: "0 auto 28px" }}>
          <Image
            src="/brand/beslimnow-logo.png"
            alt={m.header.logoAlt}
            width={1200}
            height={252}
            sizes="200px"
            priority
            style={{ width: "100%", height: "auto", display: "block" }}
          />
        </Link>
        <section
          style={{
            background: colors.white,
            border: `1px solid ${colors.line}`,
            borderRadius: 20,
            boxShadow: shadows.card,
            padding: "32px clamp(20px, 6vw, 40px)",
            textAlign: "center",
          }}
        >
          <div aria-live="polite">
            <Icon style={{ fontSize: 48, color }} />
            <Typography.Title
              level={1}
              style={{
                fontFamily: fonts.display,
                fontWeight: 400,
                fontSize: 30,
                lineHeight: 1.2,
                color: colors.navy,
                margin: "16px 0 8px",
              }}
            >
              {wiseWaiting ? t.wiseHeading : t[`${state}Title`]}
            </Typography.Title>
            <Typography.Paragraph style={{ fontSize: 16, lineHeight: 1.6, color: colors.muted, margin: 0 }}>
              {format(wiseWaiting ? t.wiseText : t[`${state}Text`], values)}
            </Typography.Paragraph>
          </div>

          <Flex
            justify="space-between"
            align="baseline"
            gap={16}
            style={{
              margin: "24px 0",
              padding: "16px 0",
              borderTop: `1px solid ${colors.line}`,
              borderBottom: `1px solid ${colors.line}`,
              textAlign: "left",
            }}
          >
            <span>
              <span style={{ display: "block", fontWeight: 600 }}>{item}</span>
              <span style={{ fontFamily: fonts.mono, fontSize: 13, color: colors.muted }}>{orderNumber}</span>
            </span>
            <span style={{ fontFamily: fonts.display, fontSize: 24, color: colors.navy, whiteSpace: "nowrap" }}>
              {price}
            </span>
          </Flex>

          {payable && showWise && (
            <Flex vertical gap={12}>
              <WisePayment
                orderNumber={orderNumber}
                price={price}
                receiptApi={`/api/payments/${orderNumber}/receipt?${new URLSearchParams({ key: orderKey })}`}
                initialReceipts={receipts}
              />
              {!wiseOnly && (
                <Button type="link" onClick={() => setWiseChosen(false)}>
                  {t.wiseOther}
                </Button>
              )}
            </Flex>
          )}
          {payable && methods && !showWise && (
            <Flex vertical gap={12}>
              {pickMethod ? (
                <>
                  <span style={{ fontWeight: 600, textAlign: "left" }}>{t.chooseMethod}</span>
                  {choices.map((method, index) => (
                    <Button
                      key={method}
                      size="large"
                      block
                      type={index === 0 ? "primary" : "default"}
                      loading={opening === method}
                      disabled={opening !== null && opening !== method}
                      onClick={() => (method === WISE ? setWiseChosen(true) : void pay(method))}
                      icon={
                        method === WISE ? (
                          // eslint-disable-next-line @next/next/no-img-element -- a 1.5 KB SVG
                          <img
                            src="/payments/wise-logo.svg"
                            alt=""
                            width={53}
                            height={12}
                            style={{ display: "block" }}
                          />
                        ) : method === "amboss" ? (
                          // eslint-disable-next-line @next/next/no-img-element -- a 1 KB SVG
                          <img
                            src="/payments/cashapp-logo.svg"
                            alt=""
                            width={18}
                            height={18}
                            style={{ display: "block" }}
                          />
                        ) : undefined
                      }
                    >
                      {method === "card" ? t.card : method === WISE ? t.wiseMethod : (METHOD_NAMES[method] ?? method)}
                    </Button>
                  ))}
                </>
              ) : (
                <Button
                  size="large"
                  block
                  type="primary"
                  icon={<LockOutlined />}
                  loading={opening !== null}
                  onClick={() => void pay(choices[0] ?? "")}
                  style={{ height: 56, fontSize: 17 }}
                >
                  {label}
                </Button>
              )}
              {state === "unpaid" && cardChoice && (
                <span style={{ fontSize: 13, lineHeight: 1.55, color: colors.muted }}>{t.identityNote}</span>
              )}
            </Flex>
          )}
          {(unavailable || (payable && !methods)) && (
            <Alert type="warning" showIcon title={t.unavailable} style={{ marginTop: 16, textAlign: "left" }} />
          )}

          <Flex wrap gap={8} justify="center" style={{ marginTop: 24 }}>
            {contactLinks().map((link) => (
              <Button
                key={link.key}
                type="text"
                href={link.href}
                target={link.key === "email" ? undefined : "_blank"}
                icon={<ContactIcon kind={link.key} style={{ color: CONTACT_COLORS[link.key] }} />}
              >
                {m.contact.apps[link.key]}
              </Button>
            ))}
          </Flex>
        </section>
      </div>
    </main>
  )
}
