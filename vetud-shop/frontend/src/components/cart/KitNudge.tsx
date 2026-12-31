"use client"

import type { HttpTypes } from "@medusajs/types"
import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import Icon from "@/components/brand/Icon"
import { LocalizedNextLink } from "@/components/common/links"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { cartVials, kitProgress } from "@/lib/kit"
import { useStore } from "../store/StoreProvider"

/**
 * How many more vials the cart needs for the next kit discount, with the way to add them. Only with a
 * vial in the cart and a step still ahead; once a step is reached CartSavings shows what it takes off.
 */
export default function KitNudge({
  items,
  onNavigate,
}: {
  items: HttpTypes.StoreCartLineItem[]
  onNavigate?: () => void
}) {
  const ct = useContentTranslator()
  const { kitTiers } = useStore()
  const vials = cartVials(items).reduce((sum, item) => sum + Number(item.quantity), 0)
  const { next } = kitProgress(vials, kitTiers)
  if (!vials || !next) return null
  const percent = new Intl.NumberFormat(ct.locale, { style: "percent" }).format(next.percent_off / 100)
  const plain = { translateValues: false }
  return (
    <Box
      component={LocalizedNextLink}
      href="/build-your-own-kit"
      onClick={onNavigate}
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.25,
        minHeight: 48,
        mt: 1,
        px: 1.75,
        py: 1,
        border: "1px solid",
        borderColor: "brand.line",
        borderRadius: 2.5,
        bgcolor: "brand.mintWash",
        color: "text.primary",
        textDecoration: "none",
        transition: "border-color .15s",
        "&:hover, &:focus-visible": { borderColor: "brand.blue" },
      }}
    >
      <Icon name="package" sx={{ fontSize: 20, flexShrink: 0, color: "secondary.main" }} />
      <Typography variant="body2" component="span" sx={{ flex: 1, minWidth: 0, fontWeight: 600 }}>
        {next.missing === 1
          ? ct.template("Add 1 more vial for {v0} off every vial.", { v0: percent }, plain)
          : ct.template("Add {v0} more vials for {v1} off every vial.", { v0: next.missing, v1: percent }, plain)}
      </Typography>
      <Box
        component="span"
        sx={{
          display: "inline-flex",
          alignItems: "center",
          gap: 0.5,
          flexShrink: 0,
          fontSize: 13.5,
          fontWeight: 650,
          color: "brand.blue",
        }}
      >
        {ct("Pick vials")}
        <Icon name="arrowRight" sx={{ fontSize: 16 }} />
      </Box>
    </Box>
  )
}
