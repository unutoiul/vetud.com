import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import { alpha } from "@mui/material/styles"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { brand } from "@/theme/tokens"

/** From this width the header has room for the note next to the logo, beside the desktop menu. */
export const MANUFACTURER_NOTE_IN_HEADER = "@media (min-width: 1320px)"
/** Below it, the homepage hero shows the note instead. */
export const MANUFACTURER_NOTE_IN_HERO = "@media (max-width: 1319.95px)"

/**
 * Who VETUD is (owner, 2026-12-21): "we represent a peptides manufacturer from China with 20 years in
 * the industry". Next to the logo in the header on wide screens, as two short lines after a hairline;
 * as one line at the top of the homepage hero on narrower ones, where the header has no room for it.
 */
export default function ManufacturerNote({ variant = "header" }: { variant?: "header" | "pill" }) {
  const ct = useContentTranslator()
  const lines = [ct("Representing a peptide manufacturer from China"), ct("20 years in the industry")]

  if (variant === "pill")
    return (
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          width: "fit-content",
          maxWidth: "100%",
          mx: "auto",
          px: 1.5,
          py: 0.75,
          borderRadius: 999,
          border: "1px solid",
          borderColor: "brand.lineStrong",
          bgcolor: alpha(brand.white, 0.85),
        }}
      >
        <Typography
          component="span"
          sx={{
            flexShrink: 0,
            fontSize: 12,
            fontWeight: 800,
            color: "brand.white",
            bgcolor: "brand.navy",
            px: 0.75,
            borderRadius: 1,
          }}
        >
          {ct("20 yrs")}
        </Typography>
        <Typography component="span" sx={{ fontSize: 12, fontWeight: 600, lineHeight: 1.35, color: "brand.navy" }}>
          {lines[0]}
        </Typography>
      </Box>
    )

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        minWidth: 0,
        pl: 2,
        borderLeft: "1px solid",
        borderColor: "brand.lineStrong",
        lineHeight: 1.35,
      }}
    >
      <Typography
        component="span"
        sx={{ fontSize: { xs: 11.5, xl: 12.5 }, whiteSpace: "nowrap", fontWeight: 700, color: "brand.navy" }}
      >
        {lines[0]}
      </Typography>
      <Typography
        component="span"
        sx={{ fontSize: { xs: 11.5, xl: 12.5 }, whiteSpace: "nowrap", color: "text.secondary" }}
      >
        {lines[1]}
      </Typography>
    </Box>
  )
}
