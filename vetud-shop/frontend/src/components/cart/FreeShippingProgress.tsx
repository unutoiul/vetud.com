"use client"
import { useContentTranslator } from "@/i18n/use-content-translator"

import { TruckIcon as LocalShippingOutlinedIcon } from "@/components/brand/Icon"
import Box from "@mui/material/Box"
import LinearProgress from "@mui/material/LinearProgress"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import { useMoney } from "@/lib/money"
import { useStore } from "../store/StoreProvider"

/**
 * How far the cart is from free standard delivery. The threshold is set in Admin (Free shipping) and
 * read from the visitor's region, so it changes without a release. Shown in the cart, on product
 * pages and in the checkout summary.
 *
 * `standardPrice`: what Standard delivery really costs this order, once checkout knows. It has the last
 * word, so the bar never says "free" beside a delivery price.
 */
export default function FreeShippingProgress({
  itemTotal,
  currencyCode,
  standardPrice,
}: {
  itemTotal: number
  currencyCode: string
  standardPrice?: number | null
}) {
  const ct = useContentTranslator()
  const money = useMoney()
  const { region } = useStore()
  // The threshold belongs to the visitor's region; the cart is always in that region's currency.
  const threshold = region.currencyCode === currencyCode ? region.freeShippingThreshold : undefined
  if (!threshold) {
    return null
  }
  const free = standardPrice === 0
  const remaining = free ? 0 : Math.max(0, threshold - itemTotal)
  if (!remaining && standardPrice) return null
  const progress = free ? 100 : Math.min(100, (itemTotal / threshold) * 100)

  return (
    <Box sx={{ bgcolor: "brand.mintWash", border: "1px solid", borderColor: "brand.line", borderRadius: 2.5, p: 1.75 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
        <LocalShippingOutlinedIcon fontSize="small" sx={{ color: "secondary.main" }} />
        <Typography variant="body2" sx={{ fontWeight: 600 }} aria-live="polite">
          {ct(
            remaining <= 0
              ? "Standard delivery is free on this order"
              : itemTotal > 0
                ? `${money(remaining, currencyCode)} away from free standard delivery`
                : `Free standard delivery on orders over ${money(threshold, currencyCode, { whole: true })}`,
          )}
        </Typography>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={progress}
        color="secondary"
        aria-label={ct("Progress towards free delivery")}
        sx={{ height: 6, borderRadius: 3, bgcolor: "brand.line" }}
      />
    </Box>
  )
}
