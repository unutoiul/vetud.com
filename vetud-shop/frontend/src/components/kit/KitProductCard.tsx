"use client"

import Box from "@mui/material/Box"
import Button from "@mui/material/Button"
import Typography from "@mui/material/Typography"
import Image from "next/image"
import { useState } from "react"
import ProductArt from "@/components/product/ProductArt"
import QuantityStepper from "@/components/product/QuantityStepper"
import { LocalizedNextLink } from "@/components/common/links"
import { visuallyHidden } from "@/components/common/visually-hidden"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { KIT_SIZE, type KitProduct } from "@/lib/kit"
import { useMoney } from "@/lib/money"
import { brand } from "@/theme/tokens"
import type { KitSelection } from "./kit-selection"

type KitProductCardProps = {
  product: KitProduct
  selection: KitSelection
  currencyCode: string
  /** The kit discount reached so far, taken off the price shown; 0 for supplies. */
  percentOff?: number
  /** Offers "Add 10" beside "Add", for a kit of one peptide. */
  fillable?: boolean
  onChange: (variantId: string, quantity: number) => void
}

/** One product in the builder: photo, sizes, price, and how many are in the kit. */
export default function KitProductCard({
  product,
  selection,
  currencyCode,
  percentOff = 0,
  fillable,
  onChange,
}: KitProductCardProps) {
  const ct = useContentTranslator()
  const money = useMoney()
  const { choices } = product
  // Opens on a size that's already in the kit, so its quantity shows straight away after a reload.
  const [picked, setPicked] = useState<string>()
  const choice =
    choices.find((item) => item.variantId === picked) ?? choices.find((item) => selection[item.variantId]) ?? choices[0]
  const quantity = selection[choice.variantId] ?? 0
  const title = ct(product.title)
  const price = choice.price * (1 - percentOff / 100)
  const name = `${title} ${ct(choice.amount)}`

  return (
    <Box
      component="li"
      sx={{
        containerType: "inline-size",
        display: "grid",
        gridTemplateColumns: { xs: "84px minmax(0, 1fr)", sm: "96px minmax(0, 1fr)" },
        gap: 1.5,
        p: 1.5,
        borderRadius: "12px",
        border: "1px solid",
        borderColor: quantity ? "brand.blue" : "divider",
        bgcolor: brand.white,
        transition: "border-color .15s",
      }}
    >
      <Box
        component={LocalizedNextLink}
        href={`/products/${product.handle}`}
        aria-hidden
        tabIndex={-1}
        sx={{ position: "relative", display: "block", aspectRatio: "1 / 1", alignSelf: "start" }}
      >
        {product.image ? (
          <Image src={product.image} alt="" fill sizes="96px" style={{ objectFit: "contain" }} />
        ) : (
          <ProductArt code={product.code} accent={product.accent} kind={product.artKind} />
        )}
      </Box>
      <Box sx={{ minWidth: 0, display: "flex", flexDirection: "column" }}>
        <Typography
          component="h3"
          sx={{ fontSize: 15.5, fontWeight: 700, lineHeight: 1.35, letterSpacing: "-.01em", overflowWrap: "anywhere" }}
        >
          <Box
            component={LocalizedNextLink}
            href={`/products/${product.handle}`}
            sx={{ color: "inherit", textDecoration: "none", "&:hover": { color: "brand.blue" } }}
          >
            {title}
          </Box>
        </Typography>

        {choices.length > 1 ? (
          <Box
            role="radiogroup"
            aria-label={ct.template("Size of {v0}", { v0: title }, { translateValues: false })}
            sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, mt: 0.75 }}
          >
            {choices.map((item) => {
              const selected = item.variantId === choice.variantId
              const count = selection[item.variantId] ?? 0
              return (
                <Box
                  key={item.variantId}
                  component="button"
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setPicked(item.variantId)}
                  sx={{
                    minHeight: 36,
                    px: 1.25,
                    borderRadius: "7px",
                    border: "1px solid",
                    borderColor: selected ? "brand.blue" : "brand.lineStrong",
                    bgcolor: selected ? "brand.mintLight" : brand.white,
                    color: "brand.ink",
                    font: "inherit",
                    fontSize: 13,
                    fontWeight: selected ? 700 : 550,
                    lineHeight: 1.3,
                    cursor: "pointer",
                    "&:hover": { borderColor: "brand.blue" },
                    "&:focus-visible": { outline: "2px solid", outlineColor: "brand.blue", outlineOffset: 2 },
                  }}
                >
                  {ct(item.amount)}
                  {count ? (
                    <Box component="span" sx={{ ml: 0.5, color: "brand.blue", fontVariantNumeric: "tabular-nums" }}>
                      ×{count}
                    </Box>
                  ) : null}
                </Box>
              )
            })}
          </Box>
        ) : (
          <Typography sx={{ mt: 0.5, fontSize: 13, lineHeight: 1.5, color: "text.secondary" }}>
            {ct(choice.amount)}
          </Typography>
        )}

        <Box
          sx={{
            mt: "auto",
            pt: 1.25,
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1,
          }}
        >
          <Typography
            component="p"
            sx={{
              fontSize: 16,
              fontWeight: 700,
              lineHeight: 1.3,
              fontVariantNumeric: "tabular-nums",
              // On a narrow card the price has its own row on every card, not only where it's too long.
              "@container (max-width: 380px)": { flexBasis: "100%" },
            }}
          >
            {money(price, currencyCode)}
            {choice.regular > price ? (
              <Box
                component="span"
                sx={{
                  ml: 0.75,
                  fontSize: 13,
                  fontWeight: 500,
                  color: "text.secondary",
                  textDecoration: "line-through",
                }}
              >
                <Box component="span" sx={visuallyHidden}>
                  {ct("Regular price")}{" "}
                </Box>
                {money(choice.regular, currencyCode)}
              </Box>
            ) : null}
          </Typography>
          {quantity ? (
            <Box sx={{ ml: "auto" }}>
              <QuantityStepper
                size="small"
                value={quantity}
                min={0}
                max={choice.max}
                onChange={(value) => onChange(choice.variantId, value)}
                label={ct.template("Quantity of {v0}", { v0: name }, { translateValues: false })}
              />
            </Box>
          ) : (
            <Box sx={{ display: "flex", gap: 0.5, ml: "auto" }}>
              {fillable && choice.max >= KIT_SIZE ? (
                <Button
                  variant="text"
                  onClick={() => onChange(choice.variantId, KIT_SIZE)}
                  aria-label={ct.template("Add {v0} of {v1}", { v0: KIT_SIZE, v1: name }, { translateValues: false })}
                  sx={{ minWidth: 0, minHeight: 44, px: 1, py: 0, fontSize: 13.5, color: "brand.blue" }}
                >
                  {ct.template("Add {v0}", { v0: KIT_SIZE })}
                </Button>
              ) : null}
              <Button
                variant="outlined"
                onClick={() => onChange(choice.variantId, 1)}
                aria-label={ct.template("Add {v0}", { v0: name }, { translateValues: false })}
                sx={{ minWidth: 0, minHeight: 44, px: 2.25, py: 0, fontSize: 13.5 }}
              >
                {ct("Add")}
              </Button>
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  )
}
