"use client"

import Alert from "@mui/material/Alert"
import Box from "@mui/material/Box"
import Button from "@mui/material/Button"
import CircularProgress from "@mui/material/CircularProgress"
import Dialog from "@mui/material/Dialog"
import IconButton from "@mui/material/IconButton"
import { alpha, keyframes, type SxProps, type Theme } from "@mui/material/styles"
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
import { BOOK, requestBook, startBookCheckout } from "./book"
import BookCover from "./BookCover"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const noMotion = "@media (prefers-reduced-motion: reduce)"

// The success mark: the ring draws itself, then the tick, then a soft pulse.
const drawRing = keyframes`
  from { stroke-dashoffset: 164; }
  to { stroke-dashoffset: 0; }
`
const drawTick = keyframes`
  from { stroke-dashoffset: 30; }
  to { stroke-dashoffset: 0; }
`
const pulse = keyframes`
  from { transform: scale(.85); opacity: .6; }
  to { transform: scale(1.6); opacity: 0; }
`

/**
 * The shop's pop-up for the $4.99 PDF book, the same offer as vetud.com's (owner request 2026-11-29):
 * an email address first, then "Check your email" with a button to pay at once. The emailed link
 * opens the book's page (/<country>/book), where they can pay later. It takes the place of the
 * newsletter pop-up while the newsletter is hidden (see welcome/WelcomeExperience).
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
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle")
  const [payStatus, setPayStatus] = useState<"idle" | "opening" | "error">("idle")
  const submitting = useRef(false)
  const emailInput = useRef<HTMLInputElement>(null)
  const emailInvalid = !EMAIL_PATTERN.test(email.trim()) || email.trim().length > 254
  const sent = status === "success"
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
      // We email a link to the book's page, where they pay.
      await requestBook({ email, countryCode, locale, website })
      setStatus("success")
      onRequested()
    } catch {
      setStatus("error")
    } finally {
      submitting.current = false
    }
  }

  // Once the email with the pay link is sent, they can also pay at once. Stripe takes the same
  // address, and after payment the book's link is emailed to it (the thank-you page says so).
  const payNow = async () => {
    if (payStatus === "opening") return
    setPayStatus("opening")
    try {
      window.location.assign(await startBookCheckout({ email: email.trim(), countryCode, locale }))
    } catch {
      setPayStatus("error")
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
          paper: { sx: [screenSx, { maxWidth: sent ? 520 : 1040 }] as SxProps<Theme> },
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
          {sent ? (
            <IconButton
              onClick={onDismiss}
              aria-label={ct("Close")}
              sx={{ color: "brand.onNavyMuted", "&:hover": { color: "brand.onNavy", bgcolor: "brand.navy" } }}
            >
              <Icon name="close" sx={{ fontSize: 20 }} />
            </IconButton>
          ) : (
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
          )}
        </Box>

        {sent ? (
          <Box
            role="status"
            aria-live="polite"
            aria-atomic="true"
            sx={{
              position: "relative",
              zIndex: 1,
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              p: { xs: "4px 20px 36px", sm: "4px 40px 44px" },
              animation: `${arrival} 400ms ease-out both`,
            }}
          >
            <Box aria-hidden sx={{ position: "relative", width: 72, height: 72, mb: 2.5 }}>
              <Box
                sx={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: "50%",
                  bgcolor: alpha(brand.cyan, 0.3),
                  animation: `${pulse} 900ms 600ms ease-out both`,
                  [noMotion]: { display: "none" },
                }}
              />
              <Box
                component="svg"
                viewBox="0 0 56 56"
                sx={{
                  position: "relative",
                  display: "block",
                  width: 72,
                  height: 72,
                  "& circle": {
                    strokeDasharray: 164,
                    transform: "rotate(-90deg)",
                    transformOrigin: "center",
                    animation: `${drawRing} 550ms ease-out both`,
                  },
                  "& path": { strokeDasharray: 30, animation: `${drawTick} 320ms 420ms ease-out both` },
                  [noMotion]: { "& circle, & path": { animation: "none" } },
                }}
              >
                <circle cx="28" cy="28" r="26" fill={alpha(brand.cyan, 0.14)} stroke={brand.cyan} strokeWidth="2.5" />
                <path
                  d="M17 29l8 8 15-16"
                  fill="none"
                  stroke={brand.cyan}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Box>
            </Box>
            <Typography
              id="book-popup-title"
              variant="h2"
              sx={{ fontSize: { xs: 30, sm: 38 }, lineHeight: 1.08, letterSpacing: "-.05em" }}
            >
              {ct("Check your email.")}
            </Typography>
            <Typography
              id="book-popup-description"
              sx={{
                mt: 1.25,
                maxWidth: 380,
                color: "brand.onNavyMuted",
                fontSize: { xs: 15, sm: 16 },
                lineHeight: 1.6,
              }}
            >
              {ct("We emailed you a link so you can pay later. If you pay now, we’ll send your PDF to:")}
              <Box
                component="span"
                sx={{ display: "block", mt: 0.5, color: "brand.onNavy", fontWeight: 600, overflowWrap: "anywhere" }}
              >
                {email.trim()}
              </Box>
            </Typography>
            <Box sx={{ width: "100%", maxWidth: 380, mt: 3 }}>
              {payStatus === "error" ? (
                <Alert severity="error" sx={{ mb: 1.5, textAlign: "left" }}>
                  {ct("We couldn't open the checkout. Please try again, or use the link in your email.")}
                </Alert>
              ) : null}
              <Button
                fullWidth
                variant="contained"
                onClick={() => void payNow()}
                disabled={payStatus === "opening"}
                startIcon={
                  payStatus === "opening" ? <CircularProgress size={18} color="inherit" /> : <Icon name="lock" />
                }
                endIcon={payStatus === "opening" ? undefined : <Icon name="arrowRight" />}
                sx={[joinButtonSx, { mt: 0 }] as SxProps<Theme>}
              >
                {payStatus === "opening"
                  ? ct("Opening secure checkout...")
                  : ct.template("Pay {v0} now", { v0: BOOK.price }, { translateValues: false })}
              </Button>
              <Typography sx={{ mt: 1.5, color: "brand.onNavyMuted", fontSize: 13, lineHeight: 1.6 }}>
                {ct("Secure payment with Stripe. Your receipt and the book link come by email.")}
              </Typography>
            </Box>
          </Box>
        ) : (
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
                  maxWidth: { xs: 120, sm: 220, md: 320 },
                  mx: "auto",
                  p: 0,
                  border: 0,
                  borderRadius: "6px",
                  bgcolor: "transparent",
                  cursor: "pointer",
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
                  {ct("Explore the research behind 32 peptides. Enter your email for a link to buy the PDF.")}
                </Typography>

                <Box
                  component="form"
                  onSubmit={handleSubmit}
                  noValidate
                  aria-busy={status === "sending"}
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
                    disabled={status === "sending"}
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
                    disabled={status === "sending"}
                    startIcon={status === "sending" ? <CircularProgress size={18} color="inherit" /> : undefined}
                    endIcon={status === "sending" ? undefined : <Icon name="arrowRight" />}
                    sx={joinButtonSx}
                  >
                    {ct(status === "sending" ? "Sending your link..." : "Email me the book link")}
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
                      "The PDF costs {v0}, paid securely with Stripe. Pay right away or later from your email.",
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
        )}
      </Dialog>
    </OwnStyleSheet>
  )
}
