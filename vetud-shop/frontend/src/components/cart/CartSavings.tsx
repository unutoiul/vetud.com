"use client"
import { useContentTranslator } from "@/i18n/use-content-translator"

import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import Icon from "@/components/brand/Icon"
import { cartSaving } from "@/lib/cart-savings"
import { useMoney } from "@/lib/money"

type SaleLine = Parameters<typeof cartSaving>[0]

/**
 * "You save $273.60 (30%) with the sale" under the subtotal, in the cart drawer, cart page and checkout.
 * The subtotal already has the sale taken off, so this is a note, not a row to subtract again.
 */
export default function CartSavings({ items, currencyCode }: { items: SaleLine; currencyCode: string }) {
  const ct = useContentTranslator()
  const money = useMoney()
  const saving = cartSaving(items)
  if (!saving) return null
  const percent = new Intl.NumberFormat(ct.locale, { style: "percent" }).format(saving.percent / 100)

  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        px: 1.5,
        py: 1,
        borderRadius: "8px",
        bgcolor: "brand.mintWash",
        color: "brand.green675",
      }}
    >
      <Icon name="tag" sx={{ fontSize: 19, flexShrink: 0 }} />
      <Typography sx={{ fontSize: 14, fontWeight: 700, lineHeight: 1.4, color: "inherit" }}>
        {ct.template(
          "You save {v0} ({v1}) with the sale",
          { v0: money(saving.saved, currencyCode), v1: percent },
          { translateValues: false },
        )}
      </Typography>
    </Box>
  )
}
