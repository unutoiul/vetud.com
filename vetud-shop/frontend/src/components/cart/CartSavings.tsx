"use client"
import { useContentTranslator } from "@/i18n/use-content-translator"

import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import Icon from "@/components/brand/Icon"
import { cartSaving, kitSaving } from "@/lib/cart-savings"
import { useMoney } from "@/lib/money"

type SaleLine = Parameters<typeof cartSaving>[0]

/**
 * What the shopper saves, under the subtotal in the cart drawer, cart page and checkout: "You save
 * $273.60 (30%) with the sale" (already in the subtotal, so a note rather than a row to subtract
 * again) and "Your kit discount takes $28.00 off" (the discount row above, explained).
 */
export default function CartSavings({ items, currencyCode }: { items: SaleLine; currencyCode: string }) {
  const ct = useContentTranslator()
  const money = useMoney()
  const sale = cartSaving(items)
  const kit = kitSaving(items)
  if (!sale && !(kit > 0)) return null
  const plain = { translateValues: false }
  const notes = [
    sale
      ? ct.template(
          "You save {v0} ({v1}) with the sale",
          {
            v0: money(sale.saved, currencyCode),
            v1: new Intl.NumberFormat(ct.locale, { style: "percent" }).format(sale.percent / 100),
          },
          plain,
        )
      : null,
    kit > 0 ? ct.template("Your kit discount takes {v0} off", { v0: money(kit, currencyCode) }, plain) : null,
  ].filter((note) => note !== null)

  return (
    <Box
      sx={{
        display: "grid",
        gap: 0.5,
        px: 1.5,
        py: 1,
        borderRadius: "8px",
        bgcolor: "brand.mintWash",
        color: "brand.green675",
      }}
    >
      {notes.map((note) => (
        <Box key={note} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <Icon name="tag" sx={{ fontSize: 19, flexShrink: 0 }} />
          <Typography sx={{ fontSize: 14, fontWeight: 700, lineHeight: 1.4, color: "inherit" }}>{note}</Typography>
        </Box>
      ))}
    </Box>
  )
}
