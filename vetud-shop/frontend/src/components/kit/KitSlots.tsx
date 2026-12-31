"use client"

import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import Image from "next/image"
import Icon from "@/components/brand/Icon"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { KIT_ROW, KIT_SIZE, shortAmount, type KitTier } from "@/lib/kit"
import { brand } from "@/theme/tokens"

export type KitSlot = {
  key: string
  title: string
  amount: string
  image: string | null
  /** Taken out of the kit when the slot is tapped; vials already in the cart have none. */
  onRemove?: () => void
}

const slotSx = {
  display: "grid",
  gridTemplateRows: "minmax(0, 1fr) auto",
  width: "100%",
  aspectRatio: "4 / 5",
  p: 0.5,
  borderRadius: "8px",
  font: "inherit",
  color: "inherit",
  textAlign: "center",
} as const

function FilledSlot({ slot }: { slot: KitSlot }) {
  const ct = useContentTranslator()
  const name = `${ct(slot.title)} ${slot.amount}`
  const label = slot.onRemove
    ? ct.template("Take one {v0} out of the kit", { v0: name }, { translateValues: false })
    : ct.template("{v0}, already in your cart", { v0: name }, { translateValues: false })
  return (
    <Box
      component={slot.onRemove ? "button" : "div"}
      {...(slot.onRemove ? { type: "button", onClick: slot.onRemove } : { role: "img" })}
      aria-label={label}
      title={name}
      sx={{
        ...slotSx,
        position: "relative",
        border: "1px solid",
        borderColor: slot.onRemove ? "brand.cyan" : "brand.line",
        bgcolor: slot.onRemove ? brand.white : "brand.mintWash",
        cursor: slot.onRemove ? "pointer" : "default",
        animation: "kit-slot-in .28s cubic-bezier(.22,.68,0,1.05)",
        "@keyframes kit-slot-in": {
          from: { opacity: 0, transform: "translateY(-10px)" },
          to: { opacity: 1, transform: "translateY(0)" },
        },
        "& .kit-slot-remove": { opacity: 0, transition: "opacity .15s" },
        "&:hover .kit-slot-remove, &:focus-visible .kit-slot-remove": { opacity: 1 },
        "&:focus-visible": { outline: "2px solid", outlineColor: "brand.blue", outlineOffset: 2 },
      }}
    >
      <Box aria-hidden sx={{ position: "relative", minHeight: 0 }}>
        {slot.image ? (
          <Image
            src={slot.image}
            alt=""
            fill
            sizes="72px"
            style={{ objectFit: "contain", mixBlendMode: "multiply", opacity: slot.onRemove ? 1 : 0.6 }}
          />
        ) : null}
      </Box>
      <Box component="span" aria-hidden sx={{ fontSize: 11, fontWeight: 650, lineHeight: 1.35, whiteSpace: "nowrap" }}>
        {shortAmount(slot.amount)}
      </Box>
      {slot.onRemove ? (
        <Box
          className="kit-slot-remove"
          aria-hidden
          component="span"
          sx={{
            position: "absolute",
            top: 3,
            right: 3,
            display: "grid",
            placeItems: "center",
            width: 18,
            height: 18,
            borderRadius: "50%",
            bgcolor: "brand.navy",
            color: "brand.white",
          }}
        >
          <Icon name="close" sx={{ fontSize: 12 }} />
        </Box>
      ) : null}
    </Box>
  )
}

/**
 * The kit as two rows of five slots that fill up as vials are picked. A full row is where a discount
 * step starts, so the rows themselves show how far the next one is. Past ten vials the slots show
 * the kit being filled now.
 */
export default function KitSlots({ slots, tiers }: { slots: KitSlot[]; tiers: KitTier[] }) {
  const ct = useContentTranslator()
  const kit = Math.max(1, Math.ceil(slots.length / KIT_SIZE))
  const first = (kit - 1) * KIT_SIZE
  const shown = slots.slice(first)
  const percent = (value: number) => new Intl.NumberFormat(ct.locale, { style: "percent" }).format(value / 100)

  return (
    <Box
      sx={{
        p: 1.25,
        borderRadius: "14px",
        border: "1px solid",
        borderColor: "brand.lineStrong",
        bgcolor: "brand.mintLight",
      }}
    >
      {kit > 1 ? (
        <Typography sx={{ mb: 1, fontSize: 13, fontWeight: 650, lineHeight: 1.4 }}>
          {ct.template("{v0} vials picked. This is kit {v1}.", { v0: slots.length, v1: kit })}
        </Typography>
      ) : null}
      {[0, 1].map((row) => {
        const from = row * KIT_ROW
        const tier = tiers.find((item) => item.min_vials === from + KIT_ROW)
        const reached = tier ? slots.length >= tier.min_vials : false
        return (
          <Box key={row} sx={{ mt: row ? 1.25 : 0 }}>
            <Box
              component="ul"
              sx={{
                listStyle: "none",
                m: 0,
                p: 0,
                display: "grid",
                gridTemplateColumns: `repeat(${KIT_ROW}, minmax(0, 1fr))`,
                gap: 0.75,
              }}
            >
              {Array.from({ length: KIT_ROW }, (_, index) => {
                const slot = shown[from + index]
                return (
                  <li key={slot?.key ?? `empty-${index}`}>
                    {slot ? (
                      <FilledSlot slot={slot} />
                    ) : (
                      <Box
                        aria-hidden
                        sx={{
                          ...slotSx,
                          gridTemplateRows: "1fr",
                          placeItems: "center",
                          border: "1.5px dashed",
                          borderColor: "brand.lineStrong",
                          color: "brand.slate400_2",
                          fontSize: 13,
                          fontVariantNumeric: "tabular-nums",
                        }}
                      >
                        {first + from + index + 1}
                      </Box>
                    )}
                  </li>
                )
              })}
            </Box>
            {tier && kit === 1 ? (
              <Box
                sx={{
                  mt: 0.75,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1,
                  px: 0.25,
                  fontSize: 13,
                  lineHeight: 1.4,
                  fontWeight: 650,
                  color: reached ? "brand.green675" : "text.secondary",
                }}
              >
                <span>{ct.template("{v0} vials", { v0: tier.min_vials })}</span>
                <Box component="span" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5 }}>
                  {reached ? <Icon name="check" sx={{ fontSize: 17 }} /> : null}
                  {ct.template("{v0} off every vial", { v0: percent(tier.percent_off) }, { translateValues: false })}
                </Box>
              </Box>
            ) : null}
          </Box>
        )
      })}
    </Box>
  )
}
