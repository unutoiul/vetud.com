"use client"

import Alert from "@mui/material/Alert"
import Box from "@mui/material/Box"
import Button from "@mui/material/Button"
import CircularProgress from "@mui/material/CircularProgress"
import Dialog from "@mui/material/Dialog"
import { alpha } from "@mui/material/styles"
import TextField from "@mui/material/TextField"
import Typography from "@mui/material/Typography"
import { useLocale, useTranslations } from "next-intl"
import { useRef, useState, type FormEvent } from "react"
import { useContentTranslator } from "@/i18n/use-content-translator"
import OwnStyleSheet from "@/theme/OwnStyleSheet"
import { brand } from "@/theme/tokens"
import Icon from "../brand/Icon"
import Logo from "../brand/Logo"
import { AppLink } from "../common/links"
import { useStore } from "../store/StoreProvider"
import HoldButton from "../welcome/HoldButton"
import SplashBackdrop from "../welcome/SplashBackdrop"
import { arrival, emailInputSx, emailLabelSx, joinButtonSx, privacyLinkSx, screenSx } from "../welcome/WelcomeSplash"
import { BOOK, requestBook } from "./book"
import BookCover from "./BookCover"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
/**
 * The shop's pop-up for the $4.99 PDF book, the same window as vetud.com's (owner request 2026-11-29).
 * The book is paid for on vetud.com only (owner, 2026-12-02): after the email address, the visitor
 * goes straight to vetud.com's book page with that address filled in, and the emailed link leads
 * there too, to pay later. It takes the place of the newsletter pop-up while the newsletter is hidden
 * (see welcome/WelcomeExperience).
 */
export default function BookPopup({
  open,
  onDismiss,
  onRequested,
}: {
  open: boolean
  onDismiss: () => void
  onRequested: () => void
}) {
  const ct = useContentTranslator()
  const offerText = useTranslations("Offer")
  const footerText = useTranslations("Footer")
  const locale = useLocale()
  const { countryCode } = useStore()
  const [email, setEmail] = useState("")
  const [website, setWebsite] = useState("")
  const [showErrors, setShowErrors] = useState(false)
  // "leaving": on the way to vetud.com, so the form stays locked until the page changes.
  const [status, setStatus] = useState<"idle" | "sending" | "leaving" | "error">("idle")
  const submitting = useRef(false)
  const emailInput = useRef<HTMLInputElement>(null)
  const emailInvalid = !EMAIL_PATTERN.test(email.trim()) || email.trim().length > 254
  const busy = status === "sending" || status === "leaving"
  // Rendered only once it has opened, so all its styles arrive together when it opens.
  const [present, setPresent] = useState(open)
  if (open && !present) setPresent(true)

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void submit()
  }

  const submit = async () => {
    if (submitting.current) return
    setShowErrors(true)
    if (emailInvalid) {
      emailInput.current?.focus()
      return
    }
    submitting.current = true
    setStatus("sending")
    try {
      // We email them a link to vetud.com's book page, and take them there now to pay.
      const bookPage = await requestBook({ email, countryCode, locale, website })
      setStatus("leaving")
      onRequested()
      window.location.assign(bookPage)
    } catch {
      setStatus("error")
      submitting.current = false
    }
  }

  if (!present) return null

  // Its own style sheet, so opening it doesn't re-lay out the whole page (see OwnStyleSheet).
  return (
    <OwnStyleSheet name="splash">
      <Dialog
        open={open}
        // Escape still closes it (accessibility); a click on the page around it doesn't, like every other way out.
        onClose={(_, reason) => {
          if (reason !== "backdropClick") onDismiss()
        }}
        maxWidth={false}
        aria-labelledby="book-popup-title"
        aria-describedby="book-popup-description"
        slotProps={{
          paper: { sx: { ...screenSx, maxWidth: 1040 } },
          backdrop: { sx: { bgcolor: alpha(brand.navyDeep, 0.55), backdropFilter: "blur(6px)" } },
          transition: { onExited: () => setPresent(false) },
        }}
      >
        <SplashBackdrop />
        {/* The logo and "Skip for now" stay put at the top; only the content below scrolls on short screens. */}
        <Box
          component="header"
          sx={{
            position: "relative",
            zIndex: 2,
            flexShrink: 0,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 2,
            p: { xs: "12px 16px 4px", sm: "22px 32px 4px", md: "24px 40px 4px" },
            "& > span": { minWidth: 0 },
          }}
        >
          <Logo tone="light" />
          <HoldButton
            onConfirm={onDismiss}
            hint="short"
            fill={alpha(brand.cyan, 0.24)}
            startIcon={<Icon name="close" />}
            sx={{
              flexShrink: 0,
              p: { xs: "8px", sm: "8px 12px" },
              minHeight: 44,
              color: "brand.onNavyMuted",
              fontSize: { xs: 12, sm: 13 },
              "& .MuiButton-startIcon": { mr: 1 },
              "&:hover": { color: "brand.onNavy", bgcolor: "brand.navy" },
            }}
          >
            {ct("Skip for now")}
          </HoldButton>
        </Box>

        <Box
          sx={{
            position: "relative",
            zIndex: 1,
            display: "flex",
            flexDirection: "column",
            minHeight: 0,
            overflowY: "auto",
            p: { xs: "0 16px 16px", sm: "0 32px 24px", md: "0 40px 28px" },
          }}
        >
          <Box
            sx={{
              flex: 1,
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1.1fr) minmax(0, 1fr)" },
              alignContent: "center",
              alignItems: "center",
              gap: { xs: 2, sm: 3, md: 5 },
              pt: 1,
              pb: { xs: 0, md: 1 },
              animation: `${arrival} 500ms ease-out both`,
            }}
          >
            {/* Phones get a small cover, the headline and the form, so it all fits on small iPhones. */}
            <Box
              component="button"
              type="button"
              onClick={() => emailInput.current?.focus()}
              aria-label={ct("Enter your email to get the book link")}
              sx={{
                width: "100%",
                position: "relative",
                    maxWidth: { xs: 120, sm: 210, md: 290 },
                mx: "auto",
                    mt: { md: 3 },
                p: 0,
                border: 0,
                                bgcolor: "transparent",
                cursor: "pointer",
                    // A soft light behind the floating book, as on the vetud.com home page.
                    "&::before": {
                      content: '""',
                      position: "absolute",
                      inset: "4% -18% 8%",
                      borderRadius: "50%",
                      background: `radial-gradient(closest-side, ${alpha(brand.cyan, 0.3)}, transparent)`,
                      filter: "blur(22px)",
                      pointerEvents: "none",
                    },
                    "& > *": { position: "relative" },
                    "&:focus-visible": { outline: `3px solid ${brand.cyan}`, outlineOffset: 6, borderRadius: "8px" },
              }}
            >
              <BookCover alt="" sizes="(min-width: 900px) 320px, (min-width: 600px) 220px, 120px" priority />
            </Box>

            <Box component="section" sx={{ width: "100%", maxWidth: 490, minWidth: 0, mx: "auto" }}>
              <Typography
                sx={{
                  mb: { xs: 0.75, md: 2.25 },
                  color: "brand.cyan",
                  fontSize: { xs: 12, md: 13 },
                  fontWeight: 600,
                }}
              >
                {ct("PDF edition")}
              </Typography>
              <Typography
                id="book-popup-title"
                variant="h2"
                sx={{
                  maxWidth: 490,
                  fontSize: { xs: "clamp(26px, 7.6vw, 30px)", sm: 42, md: "clamp(40px, 3.6vw, 52px)" },
                  lineHeight: 1.08,
                  letterSpacing: "-.055em",
                }}
              >
                {BOOK.title}
              </Typography>
              <Typography
                sx={{
                  mt: { xs: 1, md: 1.75 },
                  color: "brand.onNavyMuted",
                  fontSize: { xs: 14, sm: 16 },
                  lineHeight: 1.6,
                }}
              >
                {ct("Explore the research behind 32 peptides. Enter your email to get the PDF.")}
              </Typography>

              <Box
                component="form"
                onSubmit={handleSubmit}
                noValidate
                aria-busy={busy}
                sx={{ position: "relative", mt: { xs: 2, md: 3.75 } }}
              >
                <TextField
                  inputRef={emailInput}
                  label={offerText("email")}
                  type="email"
                  name="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={busy}
                  error={showErrors && emailInvalid}
                  helperText={showErrors && emailInvalid ? offerText("invalidEmail") : undefined}
                  slotProps={{
                    htmlInput: {
                      autoComplete: "email",
                      inputMode: "email",
                      spellCheck: false,
                      maxLength: 254,
                      autoCapitalize: "none",
                      placeholder: "name@example.com",
                    },
                    input: { sx: emailInputSx, disableInjectingGlobalStyles: true },
                    inputLabel: { sx: emailLabelSx },
                    formHelperText: { sx: { "&.Mui-error": { color: "error.light" } } },
                  }}
                />
                <Box
                  aria-hidden="true"
                  sx={{ position: "absolute", left: -9999, width: "1px", height: "1px", overflow: "hidden" }}
                >
                  <label>
                    {ct("Leave this field empty")}
                    <input
                      type="text"
                      name="website"
                      tabIndex={-1}
                      autoComplete="off"
                      value={website}
                      onChange={(event) => setWebsite(event.target.value)}
                    />
                  </label>
                </Box>
                {status === "error" ? (
                  <Alert severity="error" sx={{ mt: 2 }}>
                    {ct("We couldn't send your link. Please try again.")}
                  </Alert>
                ) : null}
                <Button
                  type="submit"
                  variant="contained"
                  fullWidth
                  size="large"
                  disabled={busy}
                  startIcon={busy ? <CircularProgress size={18} color="inherit" /> : undefined}
                  endIcon={busy ? undefined : <Icon name="arrowRight" />}
                  sx={joinButtonSx}
                >
                  {ct(
                    status === "leaving"
                      ? "Taking you to vetud.com..."
                      : status === "sending"
                        ? "Sending your link..."
                        : "Get the book",
                  )}
                </Button>
                {/* An email sign-up still says where its privacy terms are: one small link on this line. */}
                <Typography
                  id="book-popup-description"
                  sx={{
                    mt: { xs: 1, md: 1.5 },
                    textAlign: "center",
                    fontSize: 12,
                    lineHeight: 1.6,
                    color: "brand.onNavyMuted",
                  }}
                >
                  {ct.template(
                    "The PDF costs {v0}. You’ll pay securely with Stripe on vetud.com, VETUD’s learning site, and we email you the link too.",
                    { v0: BOOK.price },
                    { translateValues: false },
                  )}{" "}
                  <AppLink href="/legal/privacy" target="_blank" rel="noopener" sx={privacyLinkSx}>
                    {footerText("privacy")}
                  </AppLink>
                </Typography>
              </Box>
            </Box>
          </Box>
        </Box>
      </Dialog>
    </OwnStyleSheet>
  )
}
