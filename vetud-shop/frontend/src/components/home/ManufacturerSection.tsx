import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import { alpha } from "@mui/material/styles"
import Icon from "@/components/brand/Icon"
import { AppLink } from "@/components/common/links"
import Section from "@/components/common/Section"
import { getContentTranslator } from "@/i18n/server-content"
import { brand } from "@/theme/tokens"

const hairline = alpha(brand.onNavy, 0.16)

/**
 * The manufacturer behind VETUD, on the homepage only, just above "What you get with VETUD" (owner,
 * 2026-12-22). Its photos sit in the cards of that section (ProductFacts), each shown once.
 *
 * The facts are the owner's, about the manufacturer and not about VETUD itself: 20+ years, GMP-certified
 * facilities, traceable custom and bulk peptides, 99%+ purity, 14 countries. The owner must be able to
 * back each one (certificate, customer list) if asked.
 */
export default async function ManufacturerSection() {
  const ct = await getContentTranslator()
  const stats = [
    { value: "20+", label: ct("years of experience") },
    { value: "GMP", label: ct("certified facilities") },
    { value: "99%+", label: ct("research-grade purity") },
    { value: "14", label: ct("countries supplied") },
  ]

  return (
    <Section tone="navy" tight aria-labelledby="manufacturer-title">
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 7fr) minmax(0, 5fr)" },
          gap: { xs: 3.5, lg: 8 },
          alignItems: "center",
        }}
      >
        <Box>
          <Typography
            sx={{
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              color: "brand.tealBright",
            }}
          >
            {ct("Our manufacturer")}
          </Typography>
          <Typography
            id="manufacturer-title"
            variant="h3"
            component="h2"
            sx={{ mt: 1.25, fontSize: { xs: 28, md: 36 }, color: "brand.onNavy", textWrap: "balance" }}
          >
            {ct("Made in GMP-certified facilities")}
          </Typography>
          <Typography
            sx={{ mt: 2, maxWidth: 680, fontSize: { xs: 16, md: 17 }, lineHeight: 1.7, color: "brand.onNavyMuted" }}
          >
            {ct(
              "VETUD represents a professional peptide manufacturer in China with more than 20 years of experience. Its GMP-certified facilities make fully traceable custom and bulk peptides to strict research-grade purity standards of 99% or higher, for the research, pharmaceutical and biotechnology industries in 14 countries.",
            )}
          </Typography>
          <AppLink
            href="/standards"
            sx={{
              mt: 2,
              display: "inline-flex",
              alignItems: "center",
              gap: 1,
              minHeight: 44,
              color: "brand.tealBright",
              fontSize: 15,
              fontWeight: 700,
            }}
          >
            {ct("How we check every batch")}
            <Icon name="arrowRight" sx={{ fontSize: 17 }} />
          </AppLink>
        </Box>

        <Box
          component="ul"
          sx={{
            listStyle: "none",
            p: 0,
            m: 0,
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            borderTop: "1px solid",
            borderColor: hairline,
          }}
        >
          {stats.map((stat, index) => (
            <Box
              component="li"
              key={stat.value}
              sx={{
                py: { xs: 2, md: 2.75 },
                pl: index % 2 ? { xs: 2, md: 3.5 } : 0,
                borderLeft: index % 2 ? "1px solid" : "none",
                borderBottom: "1px solid",
                borderColor: hairline,
              }}
            >
              {/* One line for screen readers ("20+ years of experience"), two lines on screen. */}
              <Typography
                component="span"
                sx={{
                  display: "block",
                  fontSize: { xs: 30, md: 40 },
                  fontWeight: 700,
                  lineHeight: 1.1,
                  color: "brand.onNavy",
                }}
              >
                {stat.value}
              </Typography>{" "}
              <Typography component="span" sx={{ display: "block", mt: 0.5, fontSize: 14, color: "brand.onNavyMuted" }}>
                {stat.label}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>
    </Section>
  )
}
