"use client"

import Alert from "@mui/material/Alert"
import Box from "@mui/material/Box"
import CircularProgress from "@mui/material/CircularProgress"
import Dialog from "@mui/material/Dialog"
import { alpha, keyframes, type SxProps, type Theme } from "@mui/material/styles"
import TextField from "@mui/material/TextField"
import Typography from "@mui/material/Typography"
import { useTranslations } from "next-intl"
import { useRef, useState, type FormEvent } from "react"
import { useContentTranslator } from "@/i18n/use-content-translator"
import OwnStyleSheet from "@/theme/OwnStyleSheet"
import { brand } from "@/theme/tokens"
import Icon from "../brand/Icon"
import Logo from "../brand/Logo"
import { AppLink } from "../common/links"
import { subscribeToNewsletter } from "../newsletter/subscription"
import { useStore } from "../store/StoreProvider"
import Button from "@mui/material/Button"
import HoldButton from "./HoldButton"
import NewsletterPreview from "./NewsletterPreview"
import SplashBackdrop from "./SplashBackdrop"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const arrival = keyframes`
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: translateY(0); }
`

// A soft light that sweeps across the join button now and then, so it reads as something to press.
const shine = keyframes`
  0%, 55% { transform: translateX(-110%); }
  100% { transform: translateX(110%); }
`
// A centred window over the page (not a full screen), so the site stays in view behind it.
export const screenSx: SxProps<Theme> = {
  position: "relative",
  display: "flex",
  flexDirection: "column",
  width: { xs: "calc(100% - 24px)", sm: "calc(100% - 48px)" },
  maxWidth: 1120,
  maxHeight: { xs: "calc(100% - 24px)", sm: "calc(100% - 48px)" },
  m: { xs: 1.5, sm: 3 },
  borderRadius: { xs: "20px", md: "28px" },
  color: "brand.onNavy",
  bgcolor: "brand.navyDeep",
  backgroundImage: `radial-gradient(ellipse at 22% 46%, ${alpha(brand.blue, 0.42)}, transparent 65%)`,
  border: `1px solid ${alpha(brand.cyan, 0.22)}`,
  boxShadow: `0 40px 120px ${brand.blackA22}`,
  overflow: "hidden",
  // The theme's blue focus ring is too faint on this navy screen.
  "& a:focus-visible, & button:focus-visible": { outline: `2px solid ${brand.cyan}`, outlineOffset: 4 },
}

/**
 * The join button: bright, raised and glowing on the navy window, with an arrow, so it can't be
 * mistaken for the email field above it. It lifts on hover and presses in when tapped.
 */
export const joinButtonSx: SxProps<Theme> = {
  position: "relative",
  overflow: "hidden",
  minHeight: { xs: 52, sm: 56 },
  mt: { xs: 1.5, md: 2.5 },
  justifyContent: "center",
  borderRadius: "14px",
  fontSize: { xs: 16, sm: 17 },
  fontWeight: 700,
  letterSpacing: "-.01em",
  color: "brand.navyDeep",
  bgcolor: "brand.cyan",
  backgroundImage: `linear-gradient(180deg, ${brand.tealBright}, ${brand.cyan})`,
  boxShadow: `0 10px 28px ${alpha(brand.cyan, 0.38)}, inset 0 1px 0 ${alpha(brand.white, 0.6)}`,
  transition: "transform .15s ease, box-shadow .2s ease",
  "&::after": {
    content: '""',
    position: "absolute",
    inset: 0,
    backgroundImage: `linear-gradient(105deg, transparent 30%, ${alpha(brand.white, 0.55)} 50%, transparent 70%)`,
    transform: "translateX(-110%)",
    animation: `${shine} 4s 1.5s ease-in-out infinite`,
    pointerEvents: "none",
  },
  "& .MuiButton-endIcon": { ml: 1, transition: "transform .2s ease", "& svg": { width: 20, height: 20 } },
  "&:hover": {
    bgcolor: "brand.tealBright",
    backgroundImage: `linear-gradient(180deg, ${brand.mint}, ${brand.tealBright})`,
    boxShadow: `0 14px 34px ${alpha(brand.cyan, 0.5)}, inset 0 1px 0 ${alpha(brand.white, 0.7)}`,
    transform: "translateY(-1px)",
  },
  "&:hover .MuiButton-endIcon": { transform: "translateX(3px)" },
  "&:active": { transform: "translateY(1px) scale(.99)", boxShadow: `0 4px 12px ${alpha(brand.cyan, 0.3)}` },
  "&.Mui-disabled": {
    bgcolor: "brand.navySoft",
    backgroundImage: "none",
    color: "brand.onNavyMuted",
    boxShadow: "none",
    "&::after": { display: "none" },
  },
  "@media (prefers-reduced-motion: reduce)": { "&::after": { display: "none" } },
}

export const emailInputSx: SxProps<Theme> = {
  bgcolor: alpha(brand.onNavy, 0.06),
  "& input": { color: "brand.onNavy", "&::placeholder": { color: "brand.onNavyMuted", opacity: 0.7 } },
  "& input:-webkit-autofill": {
    WebkitTextFillColor: brand.onNavy,
    boxShadow: `0 0 0 40px ${brand.navy} inset`,
    caretColor: brand.onNavy,
  },
  "& .MuiOutlinedInput-notchedOutline, &.Mui-disabled .MuiOutlinedInput-notchedOutline": {
    borderColor: alpha(brand.cyan, 0.32),
  },
  "&:hover:not(.Mui-disabled):not(.Mui-focused)": { bgcolor: alpha(brand.onNavy, 0.09) },
  "&:hover:not(.Mui-disabled):not(.Mui-error) .MuiOutlinedInput-notchedOutline": {
    borderColor: alpha(brand.cyan, 0.6),
  },
  "&.Mui-focused": { bgcolor: alpha(brand.onNavy, 0.09), boxShadow: `0 0 0 4px ${alpha(brand.cyan, 0.18)}` },
  "&.Mui-focused:not(.Mui-error) .MuiOutlinedInput-notchedOutline": { borderColor: "brand.cyan" },
  "&.Mui-error .MuiOutlinedInput-notchedOutline": { borderColor: "error.light" },
  "&.Mui-error.Mui-focused": { boxShadow: `0 0 0 4px ${alpha(brand.cyan, 0.12)}` },
}

export const emailLabelSx: SxProps<Theme> = {
  color: "brand.onNavy",
  "&.Mui-focused, &.Mui-error": { color: "brand.onNavy" },
  "&.Mui-disabled": { color: "brand.onNavyMuted" },
}

export const privacyLinkSx: SxProps<Theme> = {
  whiteSpace: "nowrap",
  color: "brand.cyan",
  textUnderlineOffset: "3px",
  "&:hover": { color: "brand.onNavy" },
}

export default function WelcomeSplash({
  open,
  onDismiss,
  onSubscribed,
}: {
  open: boolean
  onDismiss: () => void
  onSubscribed: () => void
}) {
  const ct = useContentTranslator()
  const offerText = useTranslations("Offer")
  const footerText = useTranslations("Footer")
  const { countryCode } = useStore()
  const [email, setEmail] = useState("")
  const [website, setWebsite] = useState("")
  const [showErrors, setShowErrors] = useState(false)
  const [status, setStatus] = useState<"idle" | "sending" | "error">("idle")
  const submitting = useRef(false)
  const form = useRef<HTMLFormElement>(null)
  const emailInvalid = !EMAIL_PATTERN.test(email.trim()) || email.trim().length > 254
  // Rendered only while open or fading out, so all its styles arrive together when it opens.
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
      form.current?.querySelector<HTMLInputElement>('input[type="email"]')?.focus()
      return
    }
    submitting.current = true
    setStatus("sending")
    try {
      await subscribeToNewsletter({ email, consent: true, countryCode, website })
      // The splash closes as soon as the sign-up is saved: no thank-you screen.
      setStatus("idle")
      onSubscribed()
    } catch {
      setStatus("error")
    } finally {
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
        aria-labelledby="welcome-title"
        aria-describedby="welcome-description"
        slotProps={{
          paper: { sx: screenSx },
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
              pt: { xs: 1, md: 1 },
              pb: { xs: 0, md: 1 },
              animation: `${arrival} 500ms ease-out both`,
            }}
          >
            {/* Phones get just the headline and the form, so it all fits on small iPhones. */}
            <NewsletterPreview
              sx={{ display: { xs: "none", sm: "grid" } }}
              label={ct("Preview of the VETUD newsletter: subscriber offers, research news and lab updates.")}
              subject={ct("Offers and research news")}
              stories={[
                {
                  kicker: ct("Subscriber offer"),
                  title: ct("Codes for subscribers only, straight to your inbox"),
                  image: "/images/newsletter/ribbons-tirzepatide.webp",
                },
                {
                  kicker: ct("Research news"),
                  title: ct("New trials and rulings, explained in plain language"),
                  image: "/images/newsletter/research-news.webp",
                },
                {
                  kicker: ct("Lab standards"),
                  title: ct("Every lot, on the record"),
                  image: "/images/newsletter/lab-vial-filling.webp",
                },
              ]}
              chips={[ct("Subscriber-only codes"), ct("Research news"), ct("Unsubscribe anytime")]}
            />

            <Box component="section" sx={{ width: "100%", maxWidth: 490, minWidth: 0, mx: "auto" }}>
              <Typography
                sx={{ mb: { xs: 0.75, md: 2.25 }, color: "brand.cyan", fontSize: { xs: 12, md: 13 }, fontWeight: 600 }}
              >
                {ct("The VETUD research newsletter")}
              </Typography>
              <Typography
                id="welcome-title"
                variant="h2"
                sx={{
                  maxWidth: 490,
                  mb: 0,
                  fontSize: { xs: "clamp(26px, 7.6vw, 30px)", sm: 42, md: "clamp(40px, 3.6vw, 52px)" },
                  lineHeight: 1.08,
                  letterSpacing: "-.055em",
                }}
              >
                {ct("Peptide science. Made simple.")}
              </Typography>

              <>
                <Box
                  component="form"
                  ref={form}
                  onSubmit={handleSubmit}
                  noValidate
                  aria-busy={status === "sending"}
                  sx={{ position: "relative", mt: { xs: 2, md: 3.75 } }}
                >
                  <TextField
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
                      // Labels never float in this theme, so the input's autofill-detection keyframes aren't
                      // needed; adding them would put a sheet before all others each time the splash opens.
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
                      {ct("We couldn't save your signup. Please try again.")}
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
                    {ct(status === "sending" ? "Joining the newsletter..." : "Join the newsletter")}
                  </Button>
                  {/* An email sign-up still says where its privacy terms are: one small link on this line. */}
                  <Typography
                    id="welcome-description"
                    sx={{
                      mt: { xs: 1, md: 1.5 },
                      textAlign: "center",
                      fontSize: 12,
                      lineHeight: 1.6,
                      color: "brand.onNavyMuted",
                    }}
                  >
                    {ct("Free to join. Unsubscribe whenever you like.")}{" "}
                    <AppLink href="/legal/privacy" target="_blank" rel="noopener" sx={privacyLinkSx}>
                      {footerText("privacy")}
                    </AppLink>
                  </Typography>
                </Box>
              </>
            </Box>
          </Box>
        </Box>
      </Dialog>
    </OwnStyleSheet>
  )
}
