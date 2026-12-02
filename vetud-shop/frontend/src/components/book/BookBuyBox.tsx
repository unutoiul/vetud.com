"use client"

import Box from "@mui/material/Box"
import Button from "@mui/material/Button"
import Typography from "@mui/material/Typography"
import { useTranslations } from "next-intl"
import { useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { educationHref } from "@/lib/config"
import Icon from "../brand/Icon"
import { BOOK, vetudBookUrl } from "./book"

/**
 * The buy button on the shop's book page. The book is paid for on vetud.com only (owner,
 * 2026-12-02), so it opens vetud.com's book page, where Stripe takes the payment. A link from an
 * older email (?t=…) carries the visitor's address, so it is passed along and filled in there.
 */
export default function BookBuyBox() {
  const ct = useContentTranslator()
  const footerText = useTranslations("Footer")
  const param = useSearchParams().get("t") ?? ""
  // Kept from the first render, because the address bar loses it just below.
  const [token] = useState(param)
  useEffect(() => {
    if (!param) return
    // The token stands for the emailed person's address. Out of the address bar, a copied or shared
    // page address can't make everyone who opens it pay as that person (owner, 2026-11-29: Stripe
    // Link codes for other buyers reached the owner).
    const url = new URL(window.location.href)
    url.searchParams.delete("t")
    window.history.replaceState(null, "", url)
  }, [param])

  return (
    <Box sx={{ mt: 2.5 }}>
      <Button
        component="a"
        href={vetudBookUrl(token || undefined)}
        variant="contained"
        fullWidth
        size="large"
        startIcon={<Icon name="lock" />}
        endIcon={<Icon name="arrowRight" />}
        sx={{ minHeight: 52, borderRadius: "8px", fontSize: 16, fontWeight: 700 }}
      >
        {ct.template("Buy the PDF for {v0}", { v0: BOOK.price }, { translateValues: false })}
      </Button>

      <Typography
        component="div"
        sx={{
          pt: 1.5,
          color: "brand.slate625",
          fontSize: 13,
          lineHeight: 1.7,
          "& a": { color: "inherit", textDecoration: "underline", textUnderlineOffset: "2px" },
        }}
      >
        {ct("You’ll pay on vetud.com, VETUD’s learning site. Stripe sells the book for us and sends your receipt.")}{" "}
        <a href={educationHref("/legal/terms-of-use")} target="_blank" rel="noopener">
          {ct("Terms")}
        </a>
        {" · "}
        <a href={educationHref("/legal/privacy")} target="_blank" rel="noopener">
          {footerText("privacy")}
        </a>
      </Typography>
    </Box>
  )
}
