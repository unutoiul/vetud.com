"use client"

import Box from "@mui/material/Box"
import { alpha } from "@mui/material/styles"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { WHATSAPP, whatsappHref } from "@/lib/config"
import { brand } from "@/theme/tokens"

/** WhatsApp's logo (Simple Icons, CC0), drawn in the button's text colour. */
const WHATSAPP_LOGO =
  "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"

/**
 * A round WhatsApp button in the bottom corner of every page (owner, 2026-12-08): one tap opens a
 * chat with the owner, the greeting already typed. It sits under dialogs, drawers and pop-ups, and
 * clear of the iPhone home bar.
 */
export default function WhatsAppButton() {
  const ct = useContentTranslator()
  if (!WHATSAPP.number.trim()) return null
  const label = ct("Chat with us on WhatsApp")

  return (
    <Box
      component="a"
      href={whatsappHref()}
      target="_blank"
      rel="noopener"
      aria-label={label}
      title={label}
      sx={{
        position: "fixed",
        right: { xs: "max(16px, env(safe-area-inset-right))", md: 24 },
        bottom: { xs: "max(16px, env(safe-area-inset-bottom))", md: 24 },
        // Above the page, below MUI's drawers (1200) and dialogs (1300).
        zIndex: 1050,
        display: "grid",
        placeItems: "center",
        width: { xs: 54, md: 58 },
        height: { xs: 54, md: 58 },
        borderRadius: "50%",
        bgcolor: "brand.whatsapp",
        color: "brand.white",
        boxShadow: `0 8px 24px ${alpha(brand.black, 0.22)}`,
        transition: "transform .15s ease, background-color .15s ease",
        "&:hover": { bgcolor: "brand.whatsappDark", transform: "translateY(-2px)" },
        "&:active": { transform: "scale(.96)" },
        "&:focus-visible": { outline: `3px solid ${brand.navy}`, outlineOffset: 3 },
        "@media (prefers-reduced-motion: reduce)": { transition: "none", "&:hover": { transform: "none" } },
        "@media print": { display: "none" },
      }}
    >
      <Box component="svg" viewBox="0 0 24 24" aria-hidden sx={{ width: "54%", height: "54%", fill: "currentColor" }}>
        <path d={WHATSAPP_LOGO} />
      </Box>
    </Box>
  )
}
