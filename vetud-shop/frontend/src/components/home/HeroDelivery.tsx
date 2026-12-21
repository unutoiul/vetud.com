"use client"

import Box from "@mui/material/Box"
import Skeleton from "@mui/material/Skeleton"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import { alpha, keyframes } from "@mui/material/styles"
import { useLocale } from "next-intl"
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react"
import Icon, { type IconName } from "@/components/brand/Icon"
import { CarrierBadges } from "@/components/checkout/CarrierLogos"
import CountryFlag from "@/components/common/CountryFlag"
import { useContentTranslator } from "@/i18n/use-content-translator"
import type { DeliveryPromise } from "@/lib/delivery"
import { addBusinessDays, arrivalDates, DISPATCH_DAYS } from "@/lib/shipping"
import { brand } from "@/theme/tokens"

const travel = keyframes`
  from { transform: translateX(-100%); }
  to { transform: translateX(0); }
`
const arrive = keyframes`
  0%, 100% { transform: scale(1); }
  45% { transform: scale(1.12); }
`

type Dates = { today: string; shipped: string; delivery: string; arrival: string }

// Intl adds both years at New Year, even when only day and month were requested.
function dateRange(format: Intl.DateTimeFormat, start: Date, end: Date) {
  if (start.getFullYear() === end.getFullYear()) return format.formatRange(start, end)
  return `${format.format(start)}\u00a0– ${format.format(end)}`
}

/**
 * Today's date in the browser as "2026-12-21"; on the server, and while the cached page hydrates,
 * there is none yet. A plain string, so React sees the same snapshot all day.
 */
const noUpdates = () => () => {}
const browserDay = () => {
  const now = new Date()
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`
}
const serverDay = () => null

/** Dates in the reader's format, counted from today: packing days first, then the courier's days. */
function datesFrom(day: string, days: DeliveryPromise["days"], locale: string): Dates {
  const [year, month, date] = day.split("-").map(Number)
  const now = new Date(year, month - 1, date)
  const format = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" })
  const withWeekday = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short" })
  const { first, last } = arrivalDates(days, now)
  return {
    today: format.format(now),
    shipped: dateRange(format, addBusinessDays(now, DISPATCH_DAYS.min), addBusinessDays(now, DISPATCH_DAYS.max)),
    delivery: dateRange(format, first, last),
    arrival: dateRange(withWeekday, first, last),
  }
}

type HeroDeliveryProps = {
  promise: DeliveryPromise
  countryName: string
  /** "Free shipping over $200", when the region has a threshold. */
  freeShipping?: string
}

function useDeliveryDates(days: DeliveryPromise["days"]) {
  const locale = useLocale()
  const day = useSyncExternalStore(noUpdates, browserDay, serverDay)
  return useMemo(() => (day ? datesFrom(day, days, locale) : null), [day, days, locale])
}

/**
 * One line for the top of the hero on phones, where the full card sits below the product text:
 * the country, the arrival dates and the couriers' logos.
 */
export function HeroDeliveryStrip({ promise, countryName }: HeroDeliveryProps) {
  const ct = useContentTranslator()
  const dates = useDeliveryDates(promise.days)
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.25,
        px: 1.5,
        py: 1,
        border: "1px solid",
        borderColor: "brand.lineStrong",
        borderRadius: "12px",
        bgcolor: alpha(brand.white, 0.9),
      }}
    >
      <CountryFlag code={promise.country} width={24} />
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ fontSize: 11.5, lineHeight: 1.35, color: "text.secondary" }}>
          {ct.template("Delivering to {v0}", { v0: countryName }, { translateValues: false })}
        </Typography>
        <Typography sx={{ minHeight: "1.35em", fontSize: 13, fontWeight: 700, lineHeight: 1.35, color: "brand.navy" }}>
          {dates ? ct.template("Arrives {v0}", { v0: dates.arrival }, { translateValues: false }) : "\u00a0"}
        </Typography>
      </Box>
      {promise.carriers.length ? (
        <CarrierBadges carriers={promise.carriers} label={ct("Couriers")} scale={0.55} />
      ) : (
        <Icon name="truck" sx={{ fontSize: 20, color: "secondary.main" }} />
      )}
    </Box>
  )
}

// Use rows when large text or a narrow parent leaves less than 5rem per step.
const stacked = "@container (max-width: 15rem)"

/** Each connector spans exactly one column, from the centre of one stop to the next. */
function RouteSegment({ inTransit }: { inTransit: boolean }) {
  return (
    <Box
      aria-hidden
      sx={{
        position: "absolute",
        top: 0,
        left: "50%",
        width: "100%",
        height: "var(--stop-size)",
        display: "grid",
        alignItems: "center",
        overflow: "hidden",
        [stacked]: { display: "none" },
        "&::before": { content: '""', gridArea: "1/1", height: 2, bgcolor: "brand.line" },
      }}
    >
      <Box
        sx={{
          gridArea: "1/1",
          position: "relative",
          height: 2,
          bgcolor: "brand.cyan",
          "@media (prefers-reduced-motion: no-preference)": {
            animation: `${travel} ${inTransit ? "1800ms 850ms" : "700ms 100ms"} cubic-bezier(.3,0,.7,1) backwards`,
            animationPlayState: "var(--route-play, paused)",
          },
        }}
      >
        {/* The truck rides the leading edge of the second line, underneath both stop icons. */}
        {inTransit && (
          <Icon
            name="truck"
            sx={{
              position: "absolute",
              top: "50%",
              right: 0,
              transform: "translate(50%, -50%)",
              fontSize: 22,
              color: "brand.blue",
              bgcolor: "brand.white",
            }}
          />
        )}
      </Box>
    </Box>
  )
}

function DeliveryTimeline({ dates }: { dates: Dates | null }) {
  const ct = useContentTranslator()
  const timeline = useRef<HTMLOListElement>(null)

  // On phones the timeline starts below the fold. Play once when the steps are visible.
  useEffect(() => {
    const list = timeline.current
    if (!list) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio < 0.6) return
        list.style.setProperty("--route-play", "running")
        observer.disconnect()
      },
      { threshold: 0.6 },
    )
    observer.observe(list)
    return () => observer.disconnect()
  }, [])

  const steps: { icon: IconName; label: string; detail?: string; delay: number }[] = [
    { icon: "bag", label: ct("Order today"), detail: dates?.today, delay: 0 },
    { icon: "package", label: ct("Ships"), detail: dates?.shipped, delay: 550 },
    { icon: "pin", label: ct("At your door"), detail: dates?.delivery, delay: 2200 },
  ]

  return (
    <Box
      component="ol"
      ref={timeline}
      sx={{
        "--stop-size": "clamp(32px, 11cqi, 38px)",
        display: "grid",
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        gridTemplateRows: "auto auto auto",
        listStyle: "none",
        p: 0,
        m: 0,
        mt: 2.25,
        textAlign: "center",
        textWrap: "balance",
        [stacked]: {
          gridTemplateColumns: "1fr",
          gridTemplateRows: "auto",
          rowGap: 1.5,
          textAlign: "left",
        },
      }}
    >
      {steps.map((step, index) => {
        const last = index === steps.length - 1
        return (
          <Box
            component="li"
            key={step.icon}
            sx={{
              position: "relative",
              display: "grid",
              gridRow: "1 / -1",
              gridTemplateRows: "subgrid",
              justifyItems: "center",
              px: 0.25,
              [stacked]: {
                gridRow: "auto",
                gridTemplateColumns: "auto minmax(0, 1fr)",
                gridTemplateRows: "auto auto",
                columnGap: 1.25,
                justifyItems: "start",
                alignItems: "center",
              },
            }}
          >
            {!last && <RouteSegment inTransit={step.icon === "package"} />}
            <Box
              sx={{
                position: "relative",
                zIndex: 1,
                display: "grid",
                placeItems: "center",
                width: "var(--stop-size)",
                height: "var(--stop-size)",
                borderRadius: "50%",
                bgcolor: last ? "brand.navy" : "brand.mintLight",
                color: last ? "brand.white" : "brand.blue",
                [stacked]: { gridRow: "span 2" },
                "@media (prefers-reduced-motion: no-preference)": {
                  animation: `${arrive} 360ms ease-out ${step.delay}ms`,
                  animationPlayState: "var(--route-play, paused)",
                },
              }}
            >
              <Icon name={step.icon} sx={{ fontSize: 19 }} />
            </Box>
            <Typography sx={{ mt: 1, fontSize: "0.8125rem", fontWeight: 700, lineHeight: 1.35, [stacked]: { mt: 0 } }}>
              {step.label}
            </Typography>
            <Typography sx={{ mt: 0.25, fontSize: "0.78125rem", color: "brand.navySoft", lineHeight: 1.4 }}>
              {step.detail ?? <Skeleton animation={false} width="4em" height="1.4em" />}
            </Typography>
          </Box>
        )
      })}
    </Box>
  )
}

export default function HeroDelivery({ promise, countryName, freeShipping }: HeroDeliveryProps) {
  const ct = useContentTranslator()
  const dates = useDeliveryDates(promise.days)
  const heading = ct.template("Delivering to {v0}", { v0: countryName }, { translateValues: false })
  const estimate =
    dates?.arrival ??
    ct.template(
      "{v0}–{v1} business days",
      { v0: DISPATCH_DAYS.min + promise.days.min, v1: DISPATCH_DAYS.max + promise.days.max },
      { translateValues: false },
    )
  const perks: { icon: IconName; text: string }[] = [
    {
      icon: "truck",
      text: ct.template(
        "{v0}–{v1} business days in transit",
        { v0: promise.days.min, v1: promise.days.max },
        { translateValues: false },
      ),
    },
    { icon: "mail", text: ct("Tracking link by email") },
  ]
  if (promise.customs) {
    perks.push({
      icon: "shield",
      text: promise.customs === "none-us" ? ct("No customs or import fees") : ct("No customs within the EU"),
    })
  }
  if (freeShipping) perks.push({ icon: "checkCircle", text: freeShipping })

  return (
    <Box
      component="section"
      aria-label={heading}
      data-delivery-country={promise.country}
      sx={{
        containerType: "inline-size",
        mt: 3,
        maxWidth: 560,
        p: { xs: 2, lg: 2.5 },
        border: "1px solid",
        borderColor: "brand.lineStrong",
        borderRadius: "14px",
        bgcolor: brand.whiteA94,
        backdropFilter: "blur(12px)",
        boxShadow: `0 18px 44px -22px ${brand.navyA28}`,
        overflowWrap: "anywhere",
      }}
    >
      <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Stack direction="row" sx={{ alignItems: "center", gap: 1, minWidth: 0 }}>
          <CountryFlag code={promise.country} width={24} />
          <Typography sx={{ fontSize: "0.875rem", fontWeight: 700, lineHeight: 1.35, color: "brand.navy" }}>
            {countryName}
          </Typography>
        </Stack>
        {promise.carriers.length ? (
          <CarrierBadges carriers={promise.carriers} label={ct("Couriers")} scale={0.72} />
        ) : (
          <Stack direction="row" sx={{ alignItems: "center", gap: 0.5, color: "secondary.main" }}>
            <Icon name="truck" sx={{ fontSize: 18 }} />
            <Typography sx={{ fontSize: 13, fontWeight: 700 }}>{ct("Tracked")}</Typography>
          </Stack>
        )}
      </Stack>

      <Typography sx={{ mt: 1.5, fontSize: "0.8125rem", fontWeight: 600, color: "brand.navySoft" }}>
        {ct("Estimated arrival")}
      </Typography>
      <Typography
        sx={{
          mt: 0.25,
          fontSize: "clamp(1.125rem, 7.5cqi, 1.5rem)",
          fontWeight: 700,
          lineHeight: 1.3,
          letterSpacing: "-.025em",
          textWrap: "balance",
          color: "brand.navy",
        }}
      >
        {estimate}
      </Typography>

      <DeliveryTimeline dates={dates} />

      <Box
        component="ul"
        sx={{
          display: "flex",
          flexWrap: "wrap",
          columnGap: 2,
          rowGap: 0.75,
          mt: 2,
          mb: 0,
          p: 0,
          pt: 1.75,
          listStyle: "none",
          borderTop: "1px solid",
          borderColor: "divider",
        }}
      >
        {perks.map(({ icon, text }) => (
          <Box component="li" key={icon} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Icon name={icon} sx={{ fontSize: 18, color: "brand.blue" }} />
            <Typography sx={{ fontSize: "0.78125rem", fontWeight: 600, color: "text.primary" }}>{text}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  )
}
