"use client"

import Box from "@mui/material/Box"
import Button from "@mui/material/Button"
import Typography from "@mui/material/Typography"
import Image from "next/image"
import { useContentTranslator } from "@/i18n/use-content-translator"
import Icon from "../brand/Icon"

/**
 * Where a book buyer can go next. The tags tell the shop's analytics that a visitor came from here.
 * No prices: the shop shows each visitor their own currency and any sale.
 */
const SHOP = "https://www.vetudpeptides.com"
const FROM_BOOK = new URLSearchParams({
  utm_source: "vetud.com",
  utm_medium: "book_thank_you",
  utm_campaign: "book",
}).toString()

/** The best-known peptides in the book (owner, 2026-12-30), all sold by the shop. Their pictures are this site's own copies. */
const PICKS = [
  { name: "Semaglutide", slug: "semaglutide" },
  { name: "Tirzepatide", slug: "tirzepatide" },
  { name: "Retatrutide", slug: "retatrutide" },
  { name: "BPC-157", slug: "bpc-157" },
]

const newTab = { component: "a", target: "_blank", rel: "noopener" } as const

/**
 * Shown under the thank-you message once the payment is confirmed (owner request 2026-12-30): the only
 * place on vetud.com that links to the shop. Everything opens in a new tab, on the buyer's own click, so
 * this page and its "check your email" steps stay open.
 */
export default function ShopPicks() {
  const ct = useContentTranslator()
  return (
    <Box component="section" aria-labelledby="shop-picks" sx={{ maxWidth: 880, mt: { xs: 5, md: 7 } }}>
      <Typography
        id="shop-picks"
        variant="h2"
        sx={{ fontSize: { xs: 26, sm: 32 }, lineHeight: 1.12, letterSpacing: "-.04em" }}
      >
        {ct("Peptides from your book, in our shop")}
      </Typography>
      <Typography sx={{ mt: 1.25, maxWidth: 620, color: "brand.muted", fontSize: 16, lineHeight: 1.6 }}>
        {ct(
          "VETUD Peptides sells them as laboratory research materials, not for human use. The shop opens in a new tab.",
        )}
      </Typography>
      <Box
        component="ul"
        sx={{
          listStyle: "none",
          p: 0,
          m: "24px 0 0",
          display: "grid",
          gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(4, minmax(0, 1fr))" },
          gap: { xs: 1.5, sm: 2 },
        }}
      >
        {PICKS.map(({ name, slug }) => (
          <Box component="li" key={slug}>
            <Box
              {...newTab}
              href={`${SHOP}/products/${slug}?${FROM_BOOK}`}
              aria-label={ct.template(
                "{v0} in the shop (opens in a new tab)",
                { v0: name },
                { translateValues: false },
              )}
              sx={{
                display: "block",
                p: 1.5,
                borderRadius: "16px",
                border: "1px solid",
                borderColor: "brand.line",
                bgcolor: "background.paper",
                color: "text.primary",
                textDecoration: "none",
                transition: "border-color .2s",
                "&:hover": { borderColor: "brand.blue" },
                "&:focus-visible": { outline: "3px solid", outlineColor: "brand.blue", outlineOffset: 2 },
              }}
            >
              <Box sx={{ position: "relative", aspectRatio: "1" }}>
                <Image
                  src={`/images/shop/${slug}.webp`}
                  alt=""
                  fill
                  sizes="(min-width: 600px) 200px, 45vw"
                  style={{ objectFit: "contain" }}
                />
              </Box>
              <Typography component="span" sx={{ display: "block", mt: 1, fontSize: 16, fontWeight: 600 }}>
                {name}
              </Typography>
            </Box>
          </Box>
        ))}
      </Box>
      <Button
        {...newTab}
        href={`${SHOP}/shop?${FROM_BOOK}`}
        variant="contained"
        size="large"
        endIcon={<Icon name="arrowUpRight" />}
        aria-label={ct("See all products in the shop (opens in a new tab)")}
        sx={{ mt: 3, width: { xs: "100%", sm: "auto" } }}
      >
        {ct("See all products")}
      </Button>
    </Box>
  )
}
