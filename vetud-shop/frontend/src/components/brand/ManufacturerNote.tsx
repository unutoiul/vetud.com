import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import { alpha } from "@mui/material/styles"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { brand } from "@/theme/tokens"

/** From this width the header has room for the note next to the logo, beside the desktop menu, in every
 * language (since "Build your own kit" joined the menu; it was 1400px before). */
export const MANUFACTURER_NOTE_IN_HEADER = "@media (min-width: 1520px)"
/** Below it, the homepage hero shows the note instead. */
export const MANUFACTURER_NOTE_IN_HERO = "@media (max-width: 1519.95px)"

/**
 * Who VETUD is (owner, 2026-12-21): "we represent a peptides manufacturer from China with 20 years in
 * the industry". The 20 years are the manufacturer's, not VETUD's, so the two parts always read as one
 * sentence (owner, 2026-12-22): "Representing a GMP-certified peptide manufacturer / in China, with 20+
 * years of experience" (the owner's facts, also in home/ManufacturerSection). Next to the logo in the
 * header on wide screens, as two short lines after a hairline; as one sentence at the top of the
 * homepage hero on narrower ones, where the header has no room for it.
 */
export default function ManufacturerNote({ variant = "header" }: { variant?: "header" | "pill" }) {
  const ct = useContentTranslator()
  // The two halves of one sentence: the second line names the manufacturer's years, never VETUD's.
  const lines = [ct("Representing a GMP-certified peptide manufacturer"), ct("in China, with 20+ years of experience")]

  if (variant === "pill")
    return (
      <Box
        sx={{
          width: "fit-content",
          maxWidth: "100%",
          mx: "auto",
          px: 1.75,
          py: 0.75,
          borderRadius: 3,
          border: "1px solid",
          borderColor: "brand.lineStrong",
          bgcolor: alpha(brand.white, 0.85),
        }}
      >
        <Typography
          sx={{
            fontSize: 12,
            fontWeight: 600,
            lineHeight: 1.4,
            color: "brand.navy",
            textAlign: "center",
            textWrap: "balance",
          }}
        >
          {ct("Representing a GMP-certified peptide manufacturer in China,")}{" "}
          <Box component="strong" sx={{ fontWeight: 800 }}>
            {ct("with 20+ years of experience")}
          </Box>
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
        overflow: "hidden",
        pl: 2,
        borderLeft: "1px solid",
        borderColor: "brand.lineStrong",
        "& > span": {
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
          fontSize: 11.5,
          lineHeight: 1.4,
          "@media (min-width: 1700px)": { fontSize: 12.5 },
        },
      }}
    >
      <Typography component="span" sx={{ fontWeight: 700, color: "brand.navy" }}>
        {lines[0]}
      </Typography>
      <Typography component="span" sx={{ color: "text.secondary" }}>
        {lines[1]}
      </Typography>
    </Box>
  )
}
