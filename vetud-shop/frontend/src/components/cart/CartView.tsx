"use client"
import { useContentTranslator } from "@/i18n/use-content-translator"

import { useTranslations } from "next-intl"

import { LockIcon as LockOutlinedIcon, ArrowUpRightIcon as NorthEastIcon } from "@/components/brand/Icon"
import Alert from "@mui/material/Alert"
import Box from "@mui/material/Box"
import Grid from "@mui/material/Grid"
import Paper from "@mui/material/Paper"
import Skeleton from "@mui/material/Skeleton"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import { ButtonLink } from "../common/links"
import AcceptedPaymentMethods from "../common/AcceptedPaymentMethods"
import { useStore } from "../store/StoreProvider"
import CartLineItem from "./CartLineItem"
import FreeShippingProgress from "./FreeShippingProgress"
import KitNudge from "./KitNudge"
import CartSavings from "./CartSavings"
import OrderTotals from "./OrderTotals"
import PromoCodeField from "./PromoCodeField"
import { brand } from "@/theme/tokens"

export default function CartView() {
  const ct = useContentTranslator()
  const act = useTranslations("Actions")
  const t = useTranslations("Common")
  const { cart, cartReady, error, clearError, region } = useStore()

  if (!cartReady) {
    return (
      <Grid container spacing={4}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Skeleton variant="rounded" height={120} sx={{ mb: 2 }} />
          <Skeleton variant="rounded" height={120} />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Skeleton variant="rounded" height={260} />
        </Grid>
      </Grid>
    )
  }

  const items = [...(cart?.items ?? [])].sort((a, b) =>
    String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")),
  )

  if (!cart || !items.length) {
    return (
      <Stack spacing={2} sx={{ py: 6, alignItems: "flex-start" }}>
        <Typography variant="h4" component="h2">
          {ct("Your cart is empty.")}
        </Typography>
        <Typography sx={{ color: "text.secondary" }}>{ct("Add products from the catalog to get started.")}</Typography>
        <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: "wrap" }}>
          <ButtonLink href="/shop" variant="contained" endIcon={<NorthEastIcon />}>
            {act("shopCatalog")}
          </ButtonLink>
          <ButtonLink href="/build-your-own-kit" variant="outlined">
            {t("kit")}
          </ButtonLink>
        </Stack>
      </Stack>
    )
  }

  const currency = cart.currency_code ?? region.currencyCode

  return (
    <Grid container spacing={{ xs: 4, md: 6 }}>
      <Grid size={{ xs: 12, md: 7.5 }}>
        {error ? (
          <Alert severity="error" onClose={clearError} sx={{ mb: 2 }}>
            {ct(error)}
          </Alert>
        ) : null}
        <FreeShippingProgress itemTotal={Number(cart.item_total ?? 0)} currencyCode={currency} />
        <KitNudge items={items} />
        <Box sx={{ mt: 1 }}>
          {items.map((item) => (
            <CartLineItem key={item.id} item={item} currencyCode={currency} />
          ))}
        </Box>
        <ButtonLink href="/shop" variant="text" color="secondary" sx={{ mt: 2, px: 0 }}>
          {act("continueShopping")}
        </ButtonLink>
      </Grid>
      <Grid size={{ xs: 12, md: 4.5 }}>
        <Paper
          variant="outlined"
          sx={{
            p: { xs: 3, md: 4 },
            bgcolor: brand.slate25,
            borderRadius: 3,
            position: { md: "sticky" },
            top: { md: 110 },
          }}
        >
          <Typography variant="h5" component="h2" sx={{ mb: 2 }}>
            {ct("Order summary")}
          </Typography>
          <Box sx={{ mb: 2 }}>
            <PromoCodeField />
          </Box>
          <OrderTotals totals={{ ...cart, currency_code: currency }} shippingKnown={false} />
          <Box sx={{ mt: 2, "&:empty": { display: "none" } }}>
            <CartSavings items={items} currencyCode={currency} />
          </Box>
          <ButtonLink
            href="/checkout"
            variant="contained"
            size="large"
            fullWidth
            startIcon={<LockOutlinedIcon />}
            sx={{ mt: 3 }}
          >
            {act("checkout")}
          </ButtonLink>
          <Box sx={{ mt: 2.5 }}>
            <AcceptedPaymentMethods regionId={cart.region_id || undefined} currency={currency} />
          </Box>
          <Typography variant="body2" sx={{ color: "text.secondary", mt: 2 }}>
            {ct("Choose your payment method at checkout.")}
          </Typography>
        </Paper>
      </Grid>
    </Grid>
  )
}
