"use client"

import Alert from "@mui/material/Alert"
import Box from "@mui/material/Box"
import Button from "@mui/material/Button"
import IconButton from "@mui/material/IconButton"
import Typography from "@mui/material/Typography"
import Icon from "@/components/brand/Icon"
import { ButtonLink } from "@/components/common/links"
import QuantityStepper from "@/components/product/QuantityStepper"
import { useContentTranslator } from "@/i18n/use-content-translator"
import type { KitTier } from "@/lib/kit"
import { useMoney } from "@/lib/money"
import KitSlots, { type KitSlot } from "./KitSlots"

export type KitLine = {
  variantId: string
  title: string
  amount: string
  quantity: number
  /** Before the kit discount. */
  total: number
  max: number
}

export type KitTotals = {
  /** Vials picked here; `cartVials` are already in the cart and count towards the same step. */
  vials: number
  cartVials: number
  vialsTotal: number
  suppliesTotal: number
  discount: number
  total: number
  tier: KitTier | null
  next: (KitTier & { missing: number }) | null
}

type KitSummaryProps = {
  titleId: string
  /** Shown in the phone sheet, which closes. */
  onClose?: () => void
  slots: KitSlot[]
  tiers: KitTier[]
  lines: KitLine[]
  totals: KitTotals
  currencyCode: string
  busy: boolean
  ready: boolean
  error: string | null
  cartHasItems: boolean
  onChange: (variantId: string, quantity: number) => void
  onClear: () => void
  onAdd: () => void
}

function SumRow({ label, value, tone }: { label: string; value: string; tone?: "saving" | "total" }) {
  const total = tone === "total"
  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "baseline",
        gap: 2,
        py: 0.5,
        color: tone === "saving" ? "brand.green675" : "inherit",
        fontSize: total ? 17 : 14.5,
        fontWeight: total || tone === "saving" ? 700 : 500,
        lineHeight: 1.5,
      }}
    >
      <Box component="dt">{label}</Box>
      <Box component="dd" sx={{ m: 0, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
        {value}
      </Box>
    </Box>
  )
}

/** How far the next step is, in one sentence. */
export function useKitMessage({ vials, cartVials, tier, next }: KitTotals, tiers: KitTier[]) {
  const ct = useContentTranslator()
  const percent = (value: number) => new Intl.NumberFormat(ct.locale, { style: "percent" }).format(value / 100)
  const plain = { translateValues: false }
  if (!tiers.length) return ct("Pick any vials, in any mix.")
  if (next) {
    const values = { v0: next.missing, v1: percent(next.percent_off) }
    if (!vials && !cartVials) return ct.template("Pick {v0} vials and {v1} comes off every one.", values, plain)
    return next.missing === 1
      ? ct.template("Add 1 more vial for {v0} off every vial.", { v0: values.v1 }, plain)
      : ct.template("Add {v0} more vials for {v1} off every vial.", values, plain)
  }
  return tier ? ct.template("You have the full {v0} off every vial.", { v0: percent(tier.percent_off) }, plain) : ""
}

/** The kit so far: its slots, what's in it, the sum and the button. Beside the list, or in a sheet on phones. */
export default function KitSummary({
  titleId,
  onClose,
  slots,
  tiers,
  lines,
  totals,
  currencyCode,
  busy,
  ready,
  error,
  cartHasItems,
  onChange,
  onClear,
  onAdd,
}: KitSummaryProps) {
  const ct = useContentTranslator()
  const money = useMoney()
  const message = useKitMessage(totals, tiers)
  const { tier } = totals
  const percent = (value: number) => new Intl.NumberFormat(ct.locale, { style: "percent" }).format(value / 100)

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
      <Box sx={{ display: "flex", alignItems: "center", minHeight: 44, mb: 0.5, flexShrink: 0 }}>
        <Typography component="h2" variant="h5" id={titleId} sx={{ mr: "auto" }}>
          {ct("Your kit")}
        </Typography>
        {lines.length ? (
          <Button
            variant="text"
            onClick={onClear}
            disabled={busy}
            sx={{ minHeight: 44, px: 1, py: 0, mr: onClose ? 0 : -1, fontSize: 13.5, color: "text.secondary" }}
          >
            {ct("Empty the kit")}
          </Button>
        ) : null}
        {onClose ? (
          <IconButton aria-label={ct("Close your kit")} onClick={onClose} edge="end">
            <Icon name="close" />
          </IconButton>
        ) : null}
      </Box>
      {/* Beside the products, only this part scrolls: the message, the total and the button stay in view. */}
      <Box
        sx={{
          minHeight: { lg: 0 },
          mx: { lg: -1.25 },
          px: { lg: 1.25 },
          overflowY: { lg: "auto" },
          scrollbarWidth: "thin",
        }}
      >
        <KitSlots slots={slots} tiers={tiers} />
        {lines.length ? (
          <Box
            component="ul"
            aria-label={ct("In your kit")}
            sx={{
              listStyle: "none",
              m: 0,
              mt: 1.5,
              p: 0,
              borderTop: "1px solid",
              borderColor: "divider",
            }}
          >
            {lines.map((line) => (
              <Box
                component="li"
                key={line.variantId}
                sx={{
                  display: "grid",
                  gridTemplateColumns: "minmax(0, 1fr) auto minmax(64px, auto)",
                  alignItems: "center",
                  columnGap: 1.25,
                  py: 1,
                  borderBottom: "1px solid",
                  borderColor: "divider",
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: 14, fontWeight: 650, lineHeight: 1.35, overflowWrap: "anywhere" }}>
                    {line.title}
                  </Typography>
                  <Typography sx={{ fontSize: 13, lineHeight: 1.4, color: "text.secondary" }}>{line.amount}</Typography>
                </Box>
                <QuantityStepper
                  size="small"
                  value={line.quantity}
                  min={0}
                  max={line.max}
                  disabled={busy}
                  onChange={(value) => onChange(line.variantId, value)}
                  label={ct.template(
                    "Quantity of {v0}",
                    { v0: `${line.title} ${line.amount}` },
                    { translateValues: false },
                  )}
                />
                <Typography
                  sx={{
                    fontSize: 14,
                    fontWeight: 650,
                    lineHeight: 1.4,
                    textAlign: "right",
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {money(line.total, currencyCode)}
                </Typography>
              </Box>
            ))}
          </Box>
        ) : null}
      </Box>

      <Box
        sx={{
          flexShrink: 0,
          pb: { xs: "max(12px, env(safe-area-inset-bottom))", lg: 0 },
          bgcolor: { xs: "background.default", lg: "transparent" },
          // In the phone sheet the sheet itself scrolls; on a phone held sideways there's no room to pin this.
          "@media (max-width: 1199.95px) and (min-height: 560px)": { position: "sticky", bottom: 0, zIndex: 1 },
        }}
      >
        <Typography
          role="status"
          sx={{
            mt: 1.25,
            fontSize: 14.5,
            fontWeight: 650,
            lineHeight: 1.45,
            color: tier ? "brand.green675" : "inherit",
          }}
        >
          {message}
        </Typography>
        {totals.cartVials ? (
          <Typography sx={{ mt: 0.25, fontSize: 13, lineHeight: 1.5, color: "text.secondary" }}>
            {totals.cartVials === 1
              ? ct("The vial already in your cart counts too.")
              : ct.template("The {v0} vials already in your cart count too.", { v0: totals.cartVials })}
          </Typography>
        ) : null}
        {lines.length ? (
          <Box component="dl" sx={{ m: 0, mt: 1 }}>
            {totals.vials ? (
              <SumRow label={ct.count(totals.vials, "vial")} value={money(totals.vialsTotal, currencyCode)} />
            ) : null}
            {totals.discount > 0 && tier ? (
              <SumRow
                tone="saving"
                label={ct.template(
                  "Kit discount ({v0})",
                  { v0: percent(tier.percent_off) },
                  { translateValues: false },
                )}
                value={`−${money(totals.discount, currencyCode)}`}
              />
            ) : null}
            {totals.suppliesTotal ? (
              <SumRow label={ct("Lab supplies")} value={money(totals.suppliesTotal, currencyCode)} />
            ) : null}
            <SumRow tone="total" label={ct("Kit total")} value={money(totals.total, currencyCode)} />
          </Box>
        ) : null}

        {error ? (
          <Alert severity="error" sx={{ mt: 1 }}>
            {ct(error)}
          </Alert>
        ) : null}

        <Button
          variant="contained"
          size="large"
          fullWidth
          disabled={!lines.length || !ready || busy}
          onClick={onAdd}
          startIcon={<Icon name="bag" />}
          sx={{ mt: 1.25, minHeight: 52, flexShrink: 0 }}
        >
          {busy ? ct("Adding to cart…") : ct("Add kit to cart")}
        </Button>
        {!lines.length && cartHasItems ? (
          <ButtonLink
            href="/cart"
            variant="text"
            sx={{ mt: 0.5, alignSelf: "center", minHeight: 44, py: 0, fontSize: 13.5, color: "brand.blue" }}
          >
            {ct("View your cart")}
          </ButtonLink>
        ) : null}
      </Box>
    </Box>
  )
}
