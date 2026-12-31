"use client"

import Box from "@mui/material/Box"
import Button from "@mui/material/Button"
import Drawer from "@mui/material/Drawer"
import InputAdornment from "@mui/material/InputAdornment"
import MenuItem from "@mui/material/MenuItem"
import TextField from "@mui/material/TextField"
import Typography from "@mui/material/Typography"
import { useTranslations } from "next-intl"
import { useCallback, useMemo, useState, type ReactNode } from "react"
import Icon from "@/components/brand/Icon"
import { useStore } from "@/components/store/StoreProvider"
import { translateAction } from "@/i18n/actions"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { cartVials, kitProgress, type KitChoice, type KitProduct, type KitTier } from "@/lib/kit"
import { useMoney } from "@/lib/money"
import { getProductThumbnail } from "@/lib/product-images"
import { brand } from "@/theme/tokens"
import { useKitSelection } from "./kit-selection"
import KitProductCard from "./KitProductCard"
import type { KitSlot } from "./KitSlots"
import KitSummary, { useKitMessage, type KitLine, type KitTotals } from "./KitSummary"

type KitBuilderProps = {
  /** The page's title and introduction, above the list so the kit starts level with them. */
  children: ReactNode
  vials: KitProduct[]
  supplies: KitProduct[]
  tiers: KitTier[]
  categories: { handle: string; name: string }[]
  currencyCode: string
}

type Pick = { product: KitProduct; choice: KitChoice; quantity: number }

const ALL = "all"
const gridSx = {
  listStyle: "none",
  m: 0,
  p: 0,
  display: "grid",
  gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" },
  gap: 1.5,
} as const

export default function KitBuilder({ children, vials, supplies, tiers, categories, currencyCode }: KitBuilderProps) {
  const ct = useContentTranslator()
  const act = useTranslations("Actions")
  const money = useMoney()
  const { addItems, cart, cartReady, pending, error, clearError } = useStore()
  const [search, setSearch] = useState("")
  const [category, setCategory] = useState(ALL)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [adding, setAdding] = useState(false)

  const byVariant = useMemo(() => {
    const all = new Map<string, { product: KitProduct; choice: KitChoice; vial: boolean }>()
    for (const [products, vial] of [[vials, true] as const, [supplies, false] as const])
      for (const product of products)
        for (const choice of product.choices) all.set(choice.variantId, { product, choice, vial })
    return all
  }, [vials, supplies])
  const max = useCallback((variantId: string) => byVariant.get(variantId)?.choice.max ?? 0, [byVariant])
  const { selection, setQuantity, clear } = useKitSelection(max)

  const picks = Object.entries(selection).flatMap(([variantId, quantity]) => {
    const found = byVariant.get(variantId)
    return found ? [{ ...found, quantity }] : []
  })
  const pickedVials = picks.filter((pick) => pick.vial)
  const pickedSupplies = picks.filter((pick) => !pick.vial)
  const inCart = cartVials(cart?.items)
  const count = (items: { quantity: unknown }[]) => items.reduce((sum, item) => sum + Number(item.quantity), 0)
  const sum = (items: Pick[]) => items.reduce((total, { choice, quantity }) => total + choice.price * quantity, 0)

  const cartCount = count(inCart)
  const vialCount = count(pickedVials)
  const { tier, next } = kitProgress(cartCount + vialCount, tiers)
  const vialsTotal = sum(pickedVials)
  const suppliesTotal = sum(pickedSupplies)
  const discount = tier ? (vialsTotal * tier.percent_off) / 100 : 0
  const totals: KitTotals = {
    vials: vialCount,
    cartVials: cartCount,
    vialsTotal,
    suppliesTotal,
    discount,
    total: vialsTotal - discount + suppliesTotal,
    tier,
    next,
  }

  const change = (variantId: string, quantity: number) => {
    if (error) clearError()
    setQuantity(variantId, quantity)
  }

  const slots: KitSlot[] = [
    ...inCart.flatMap((item) =>
      Array.from({ length: Number(item.quantity) }, (_, index) => ({
        key: `${item.id}-${index}`,
        title: item.product_title ?? item.title,
        amount: (item.variant_title ?? "").replace(/^Vial\s*·\s*/, ""),
        image: getProductThumbnail(item.product_handle, item.thumbnail, item.variant_title) ?? null,
      })),
    ),
    ...pickedVials.flatMap(({ product, choice, quantity }) =>
      Array.from({ length: quantity }, (_, index) => ({
        key: `${choice.variantId}-${index}`,
        title: product.title,
        amount: choice.amount,
        image: product.image,
        onRemove: () => change(choice.variantId, quantity - 1),
      })),
    ),
  ]
  const lines: KitLine[] = [...pickedVials, ...pickedSupplies].map(({ product, choice, quantity }) => ({
    variantId: choice.variantId,
    title: ct(product.title),
    amount: ct(choice.amount),
    quantity,
    total: choice.price * quantity,
    max: choice.max,
  }))

  const wanted = search.trim().toLowerCase()
  const shown = vials.filter(
    (product) =>
      (category === ALL || product.categories.includes(category)) &&
      (!wanted || `${product.title} ${ct(product.title)} ${product.code}`.toLowerCase().includes(wanted)),
  )

  const addKit = async () => {
    if (!picks.length || adding) return
    setAdding(true)
    const added = await addItems(picks.map(({ choice, quantity }) => ({ variantId: choice.variantId, quantity })))
    setAdding(false)
    if (!added) return
    clear()
    setSheetOpen(false)
  }

  const message = useKitMessage(totals, tiers)
  const summary = (titleId: string, onClose?: () => void) => (
    <KitSummary
      titleId={titleId}
      onClose={onClose}
      slots={slots}
      tiers={tiers}
      lines={lines}
      totals={totals}
      currencyCode={currencyCode}
      busy={adding || pending}
      ready={cartReady}
      error={error}
      cartHasItems={Boolean(cart?.items?.length)}
      onChange={change}
      onClear={clear}
      onAdd={() => void addKit()}
    />
  )

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) 400px" },
        alignItems: "start",
        gap: { xs: 4, lg: 5 },
        // Room for the bar at the bottom of the screen on phones and tablets.
        pb: { xs: 8, lg: 0 },
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        {children}
        <Box component="section" aria-labelledby="kit-vials-title">
          <Typography component="h2" variant="h4" id="kit-vials-title">
            {ct("Pick your vials")}
          </Typography>
          <Box
            sx={{
              mt: 1.5,
              mb: 2,
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "minmax(0, 1fr) minmax(0, 260px)" },
              alignItems: "end",
              gap: 1.5,
            }}
          >
            <TextField
              type="search"
              size="small"
              label={ct("Find a peptide")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              slotProps={{
                htmlInput: { autoComplete: "off", spellCheck: false, enterKeyHint: "search" },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Icon name="search" sx={{ fontSize: 20 }} />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <TextField
              select
              size="small"
              label={act("category")}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              slotProps={{ select: { MenuProps: { slotProps: { paper: { sx: { maxHeight: 400 } } } } } }}
            >
              <MenuItem value={ALL} sx={{ minHeight: 44 }}>
                {ct("All vials")}
              </MenuItem>
              {categories.map((item) => (
                <MenuItem key={item.handle} value={item.handle} sx={{ minHeight: 44 }}>
                  {translateAction(act, item.name)}
                </MenuItem>
              ))}
            </TextField>
          </Box>
          {shown.length ? (
            <Box component="ul" sx={gridSx}>
              {shown.map((product) => (
                <KitProductCard
                  key={product.handle}
                  product={product}
                  selection={selection}
                  currencyCode={currencyCode}
                  percentOff={tier?.percent_off}
                  fillable
                  onChange={change}
                />
              ))}
            </Box>
          ) : (
            <Box sx={{ py: 5, textAlign: "center" }}>
              <Typography sx={{ color: "text.secondary" }}>{ct("No vials match your search.")}</Typography>
              <Button
                variant="outlined"
                onClick={() => {
                  setSearch("")
                  setCategory(ALL)
                }}
                sx={{ mt: 1.5 }}
              >
                {ct("Show all vials")}
              </Button>
            </Box>
          )}
        </Box>

        {supplies.length ? (
          <Box component="section" aria-labelledby="kit-supplies-title" sx={{ mt: 5 }}>
            <Typography component="h2" variant="h4" id="kit-supplies-title">
              {ct("Add lab supplies")}
            </Typography>
            <Typography sx={{ mt: 0.5, mb: 2, fontSize: 14.5, lineHeight: 1.6, color: "text.secondary" }}>
              {tiers.length
                ? ct("Optional. Supplies don’t count towards the kit discount.")
                : ct("Optional. Take only what your protocol calls for.")}
            </Typography>
            <Box component="ul" sx={gridSx}>
              {supplies.map((product) => (
                <KitProductCard
                  key={product.handle}
                  product={product}
                  selection={selection}
                  currencyCode={currencyCode}
                  onChange={change}
                />
              ))}
            </Box>
          </Box>
        ) : null}
      </Box>

      <Box
        component="aside"
        aria-labelledby="kit-title"
        sx={{
          display: { xs: "none", lg: "flex" },
          flexDirection: "column",
          position: "sticky",
          top: 104,
          // Short enough for the total and the button to be in view before scrolling, under the header.
          maxHeight: "max(520px, calc(100dvh - 236px))",
          px: 2.25,
          pt: 1,
          pb: 2,
          border: "1px solid",
          borderColor: "divider",
          borderRadius: "16px",
          bgcolor: brand.white,
        }}
      >
        {summary("kit-title")}
      </Box>

      <Box
        sx={{
          display: { xs: "flex", lg: "none" },
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 1040,
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
          pl: 2.5,
          // The WhatsApp button keeps its corner.
          pr: "86px",
          pt: 1.25,
          pb: "max(10px, env(safe-area-inset-bottom))",
          minHeight: 84,
          bgcolor: brand.white,
          borderTop: "1px solid",
          borderColor: "divider",
          boxShadow: `0 -10px 28px ${brand.navyA06}`,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontSize: 15, fontWeight: 700, lineHeight: 1.35, fontVariantNumeric: "tabular-nums" }}>
            {ct.count(vialCount + cartCount, "vial")}
            {totals.total ? ` · ${money(totals.total, currencyCode)}` : null}
          </Typography>
          <Typography sx={{ fontSize: 12.5, lineHeight: 1.4, color: tier ? "brand.green675" : "text.secondary" }}>
            {message}
          </Typography>
        </Box>
        <Button
          variant="contained"
          onClick={() => setSheetOpen(true)}
          aria-haspopup="dialog"
          sx={{ flexShrink: 0, minHeight: 46, px: 2, py: 0 }}
        >
          {ct("View kit")}
        </Button>
      </Box>

      <Drawer
        anchor="bottom"
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        sx={{ display: { lg: "none" } }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-modal": true,
            "aria-labelledby": "kit-sheet-title",
            sx: {
              maxHeight: "92dvh",
              overscrollBehavior: "contain",
              borderRadius: "18px 18px 0 0",
              px: 2.5,
              pt: 1.5,
            },
          },
        }}
      >
        <Box sx={{ width: "100%", maxWidth: 560, mx: "auto" }}>
          {summary("kit-sheet-title", () => setSheetOpen(false))}
        </Box>
      </Drawer>
    </Box>
  )
}
