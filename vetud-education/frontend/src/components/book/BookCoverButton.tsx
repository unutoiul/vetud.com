"use client"

import Box from "@mui/material/Box"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { alpha } from "@mui/material/styles"
import { brand } from "@/theme/tokens"
import { AppLink } from "../common/links"
import { BOOK } from "./book"

/** Where the "Download PDF" button sits in a picture of the book, in percent of that picture. */
export type CoverButtonArea = { left: number; top: number; width: number; height: number }

/** The "Download PDF" button in the cover photo, measured on peptides-the-complete-guide-cutout.webp. */
export const CUTOUT_BUTTON: CoverButtonArea = { left: 12.7, top: 89.3, width: 72.4, height: 7.9 }
/** The same button in the lab photo (peptides-guide-in-the-lab*.webp, 3:2). */
export const SCENE_BUTTON: CoverButtonArea = { left: 35.6, top: 80.9, width: 28.7, height: 6.5 }

/** The id of the buy form on the book's page (BookBuyBox), which the cover button submits. */
export const BOOK_BUY_FORM_ID = "book-buy-form"

const hotspot = {
  position: "absolute",
  zIndex: 2,
  display: "block",
  p: 0,
  border: 0,
  borderRadius: "999px",
  background: "transparent",
  cursor: "pointer",
  transition: "box-shadow .2s ease",
  "&:hover": { boxShadow: `0 0 0 2px ${alpha(brand.cyan, 0.9)}, 0 0 22px ${alpha(brand.cyan, 0.55)}` },
  "&:focus-visible": { outline: `3px solid ${brand.white}`, outlineOffset: 3 },
  "@media (prefers-reduced-motion: reduce)": { transition: "none" },
} as const

/**
 * Makes the "Download PDF" button printed on the cover work. Elsewhere it opens the buy form on the book's page
 * (/book#buy); on that page it submits the form, which either opens Stripe or asks for the email address.
 */
export default function BookCoverButton({ area, action }: { area: CoverButtonArea; action: "link" | "submit" }) {
  const ct = useContentTranslator()
  const label = ct.template("Get the PDF for {v0}", { v0: BOOK.price }, { translateValues: false })
  const place = { left: `${area.left}%`, top: `${area.top}%`, width: `${area.width}%`, height: `${area.height}%` }

  if (action === "link") {
    return <AppLink href="/book#buy" aria-label={label} title={label} sx={{ ...hotspot, ...place }} />
  }

  return (
    <Box
      component="button"
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        const form = document.getElementById(BOOK_BUY_FORM_ID)
        if (!(form instanceof HTMLFormElement)) return
        form.requestSubmit()
        const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        document.getElementById("buy")?.scrollIntoView({ block: "center", behavior: smooth ? "smooth" : "auto" })
      }}
      sx={{ ...hotspot, ...place }}
    />
  )
}
