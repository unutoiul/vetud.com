"use client"

import Alert from "@mui/material/Alert"
import Box from "@mui/material/Box"
import Button from "@mui/material/Button"
import Dialog from "@mui/material/Dialog"
import DialogContent from "@mui/material/DialogContent"
import Typography from "@mui/material/Typography"
import { alpha } from "@mui/material/styles"
import { useEffect, useRef, useState } from "react"
import { useContentTranslator } from "@/i18n/use-content-translator"
import OwnStyleSheet from "@/theme/OwnStyleSheet"
import { brand } from "@/theme/tokens"
import { BOOK } from "../book/book"
import BookCover from "../book/BookCover"
import Icon from "../brand/Icon"
import Logo from "../brand/Logo"
import HoldButton, { HOLD_MS } from "./HoldButton"

/**
 * The age check on a first visit, in one step (owner, 2026-12-16): hold "Yes, I am 21 or older" for
 * HOLD_MS and the site opens. The navy side advertises the PDF book.
 */
export default function EntrySplash({ open, onEnter }: { open: boolean; onEnter: () => void }) {
  const ct = useContentTranslator()
  const [underage, setUnderage] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (open) heading.current?.focus()
  }, [open])

  // Its own style sheet, so opening it on a first visit doesn't re-lay out the whole page (see OwnStyleSheet).
  return (
    <OwnStyleSheet name="entry">
      <Dialog
        open={open}
        fullWidth
        maxWidth="md"
        aria-labelledby="entry-title"
        aria-describedby="entry-description"
        // No close handler: Escape and backdrop clicks cannot dismiss this introduction.
        slotProps={{
          backdrop: { sx: { bgcolor: alpha(brand.navyDeep, 0.72), backdropFilter: "blur(7px)" } },
          paper: {
            sx: {
              m: { xs: 2, sm: 3 },
              width: { xs: "calc(100% - 32px)", sm: "calc(100% - 48px)" },
              maxHeight: "calc(100dvh - 32px)",
              borderRadius: { xs: "20px", sm: "28px" },
              bgcolor: "brand.paper",
              border: "1px solid",
              borderColor: alpha(brand.onNavy, 0.25),
              boxShadow: `0 32px 100px ${alpha(brand.navyDeep, 0.35)}`,
            },
          },
        }}
      >
        <DialogContent sx={{ p: 0 }}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, .85fr) minmax(0, 1.15fr)" },
            }}
          >
            {/* The book advert. Phones: a small cover beside the title. Wider screens: a large cover above it. */}
            <Box
              sx={{
                position: "relative",
                overflow: "hidden",
                display: "flex",
                flexDirection: "column",
                p: { xs: 3, sm: 4, md: 4.5 },
                color: "brand.onNavy",
                bgcolor: "brand.navy",
                backgroundImage: `radial-gradient(circle at 50% 36%, ${alpha(brand.blue, 0.55)}, transparent 55%), radial-gradient(ellipse at 0% 100%, ${alpha(brand.blue, 0.65)}, transparent 75%)`,
              }}
            >
              <Logo tone="light" />
              <Box
                sx={{
                  flex: 1,
                  mt: { xs: 2.5, md: 3 },
                  display: "grid",
                  gridTemplateColumns: { xs: "76px minmax(0, 1fr)", sm: "96px minmax(0, 1fr)", md: "minmax(0, 1fr)" },
                  alignItems: "center",
                  alignContent: { md: "space-between" },
                  columnGap: { xs: 2, sm: 2.5 },
                  rowGap: 3,
                }}
              >
                <Box
                  sx={{
                    position: "relative",
                    width: { xs: 76, sm: 96, md: 176 },
                    justifySelf: "center",
                    // A soft light behind the floating book, as on the home page.
                    "&::before": {
                      content: '""',
                      position: "absolute",
                      inset: "2% -22% 6%",
                      borderRadius: "50%",
                      background: `radial-gradient(closest-side, ${alpha(brand.cyan, 0.32)}, transparent)`,
                      filter: "blur(18px)",
                      pointerEvents: "none",
                    },
                    "& > *": { position: "relative" },
                  }}
                >
                  <BookCover alt={BOOK.title} sizes="(min-width: 900px) 176px, (min-width: 600px) 96px, 76px" priority />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography
                    component="p"
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.75,
                      px: 1.25,
                      py: 0.5,
                      borderRadius: "999px",
                      bgcolor: alpha(brand.cyan, 0.14),
                      color: "brand.cyan",
                      fontSize: 12,
                      fontWeight: 700,
                      letterSpacing: ".02em",
                    }}
                  >
                    <Icon name="document" sx={{ fontSize: 15 }} />
                    {ct("New PDF book")}
                  </Typography>
                  <Typography
                    component="p"
                    sx={{
                      mt: { xs: 1, md: 1.5 },
                      fontSize: { xs: 20, sm: 23, md: 27 },
                      fontWeight: 600,
                      lineHeight: 1.18,
                      letterSpacing: "-.035em",
                      textWrap: "balance",
                    }}
                  >
                    {BOOK.title}
                  </Typography>
                  <Typography
                    sx={{
                      display: { xs: "none", sm: "block" },
                      mt: 1,
                      fontSize: 14,
                      lineHeight: 1.65,
                      color: "brand.onNavyMuted",
                    }}
                  >
                    {ct("The research behind 26 peptides, explained in plain language.")}
                  </Typography>
                  <Typography
                    sx={{ mt: { xs: 0.75, md: 1.5 }, fontSize: 13, lineHeight: 1.5, color: "brand.onNavyMuted" }}
                  >
                    <Box component="span" sx={{ mr: 0.75, color: "brand.cyan", fontSize: { xs: 17, md: 20 }, fontWeight: 700 }}>
                      {BOOK.price}
                    </Box>
                    {ct("PDF, tax included")}
                  </Typography>
                </Box>
              </Box>
            </Box>

            <Box
              sx={{
                minWidth: 0,
                p: { xs: 3, sm: 4, md: 4.5 },
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
              }}
            >
              <Box
                sx={{
                  mb: 2.5,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 0.75,
                  color: "brand.teal",
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                <Icon name="shield" sx={{ fontSize: 17 }} />
                {ct("A 21+ learning space")}
              </Box>
              <Typography
                ref={heading}
                id="entry-title"
                component="h2"
                tabIndex={-1}
                sx={{
                  fontSize: { xs: 28, sm: 34 },
                  fontWeight: 600,
                  lineHeight: 1.18,
                  letterSpacing: "-.045em",
                  textWrap: "balance",
                }}
              >
                {ct("Are you 21 or older?")}
              </Typography>
              <Typography
                id="entry-description"
                sx={{ mt: 1.5, mb: 3, color: "text.secondary", fontSize: 15, lineHeight: 1.75 }}
              >
                {ct("Please confirm your age to enter this educational website.")}
              </Typography>
              <HoldButton
                fullWidth
                variant="contained"
                onConfirm={onEnter}
                fill={alpha(brand.onNavy, 0.2)}
                sx={{ minHeight: 54, borderRadius: "12px" }}
              >
                {ct("Yes, I am 21 or older")}
              </HoldButton>
              <Typography sx={{ mt: 1.25, color: "text.secondary", fontSize: 12, lineHeight: 1.7, textAlign: "center" }}>
                {ct.template("Press and hold for {v0} seconds to enter.", { v0: HOLD_MS / 1000 })}
              </Typography>
              <Button
                type="button"
                fullWidth
                variant="outlined"
                aria-pressed={underage}
                onClick={() => setUnderage(true)}
                sx={{ mt: 1.5, minHeight: 52, borderRadius: "12px" }}
              >
                {ct("No, I am under 21")}
              </Button>
              {underage ? (
                <Alert severity="info" sx={{ mt: 2, borderRadius: "12px" }}>
                  {ct("This learning space is for adults aged 21 and over. You cannot enter yet.")}
                </Alert>
              ) : null}
              <Typography sx={{ mt: 2.5, color: "text.secondary", fontSize: 12, lineHeight: 1.7, textAlign: "center" }}>
                {ct("For research and education only. Not medical advice.")}
              </Typography>
            </Box>
          </Box>
        </DialogContent>
      </Dialog>
    </OwnStyleSheet>
  )
}
