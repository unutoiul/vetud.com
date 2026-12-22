import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import { alpha } from "@mui/material/styles"
import Image from "next/image"
import Icon from "@/components/brand/Icon"
import { AppLink } from "@/components/common/links"
import Section from "@/components/common/Section"
import { getContentTranslator } from "@/i18n/server-content"
import { brand } from "@/theme/tokens"

// sizes is the width the photo is drawn at once cropped to fill its tile (wider than the tile itself).
type Photo = { src: string; alt: string; caption: string; area: "main" | "store"; position: string; sizes: string }

const hairline = alpha(brand.onNavy, 0.16)

/**
 * The manufacturer behind VETUD, with photos of its clean room and stock room, on the homepage only,
 * near the bottom of the page (owner, 2026-12-22). It replaced "What you get with VETUD".
 *
 * The facts are the owner's, about the manufacturer and not about VETUD itself: 20+ years, GMP-certified
 * facilities, traceable custom and bulk peptides, 99%+ purity, 14 countries. The owner must be able to
 * back each one (certificate, customer list) if asked.
 *
 * Photos are the owner's own, from public/images/manufacturer: cropped, colour-balanced and sharpened
 * only, with nothing added or removed. Each one appears once: the close-up of labelled boxes was dropped
 * because it repeated the storage cabinets. Lab photos of other companies (MIT, Bachem, Cytiva
 * equipment) were left out on purpose: showing them as this manufacturer would mislead buyers.
 */
export default async function ManufacturerSection() {
  const ct = await getContentTranslator()
  const stats = [
    { value: "20+", label: ct("years of experience") },
    { value: "GMP", label: ct("certified facilities") },
    { value: "99%+", label: ct("research-grade purity") },
    { value: "14", label: ct("countries supplied") },
  ]
  const photos: Photo[] = [
    {
      src: "/images/manufacturer/cleanroom.webp",
      alt: ct("Operator in a clean-room suit holding a tray of capped vials beside a vial capping machine"),
      caption: ct("Vials capped and checked in the clean room"),
      area: "main",
      position: "60% 50%",
      sizes: "(min-width: 1200px) 620px, (min-width: 600px) 85vw, 100vw",
    },
    {
      src: "/images/manufacturer/storage.webp",
      alt: ct("Glass-door storage cabinets holding boxes of vials sorted by product"),
      caption: ct("Finished vials stored by product"),
      area: "store",
      // Side by side the tile is narrow: keep the two lit cabinets on the right, not the wall between pairs.
      position: "81% 50%",
      sizes: "(min-width: 1200px) 740px, 100vw",
    },
  ]

  return (
    <Section tone="navy" tight aria-labelledby="manufacturer-title">
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 5fr) minmax(0, 7fr)" },
          gap: { xs: 4, lg: 7 },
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
          <Typography sx={{ mt: 2, fontSize: { xs: 16, md: 17 }, lineHeight: 1.7, color: "brand.onNavyMuted" }}>
            {ct(
              "VETUD represents a professional peptide manufacturer in China with more than 20 years of experience. Its GMP-certified facilities make fully traceable custom and bulk peptides to strict research-grade purity standards of 99% or higher, for the research, pharmaceutical and biotechnology industries in 14 countries.",
            )}
          </Typography>

          <Box
            component="ul"
            sx={{
              listStyle: "none",
              p: 0,
              m: 0,
              mt: { xs: 3, md: 4 },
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
                  py: { xs: 2, md: 2.5 },
                  pl: index % 2 ? { xs: 2, md: 3 } : 0,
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
                    fontSize: { xs: 30, md: 38 },
                    fontWeight: 700,
                    lineHeight: 1.1,
                    color: "brand.onNavy",
                  }}
                >
                  {stat.value}
                </Typography>{" "}
                <Typography
                  component="span"
                  sx={{ display: "block", mt: 0.5, fontSize: 14, color: "brand.onNavyMuted" }}
                >
                  {stat.label}
                </Typography>
              </Box>
            ))}
          </Box>

          <AppLink
            href="/standards"
            sx={{
              mt: 2.5,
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

        {/* The clean room large, the stock room beside it; stacked on phones at their own shapes. */}
        <Box
          sx={{
            display: "grid",
            gap: { xs: 1.25, md: 1.5 },
            gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "minmax(0, 4fr) minmax(0, 3fr)" },
            aspectRatio: { sm: "16 / 10" },
          }}
        >
          {photos.map((photo) => (
            <Box
              component="figure"
              key={photo.src}
              sx={{
                position: "relative",
                m: 0,
                overflow: "hidden",
                borderRadius: 2,
                bgcolor: "brand.navyDeep",
                aspectRatio: { xs: photo.area === "main" ? "4 / 3" : "16 / 10", sm: "auto" },
              }}
            >
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                sizes={photo.sizes}
                style={{ objectFit: "cover", objectPosition: photo.position }}
              />
              <Typography
                component="figcaption"
                sx={{
                  position: "absolute",
                  insetInline: 0,
                  bottom: 0,
                  px: { xs: 1.5, md: 2 },
                  pt: { xs: 3, md: 5 },
                  pb: { xs: 1.25, md: 1.5 },
                  fontSize: { xs: 13, md: 13.5 },
                  fontWeight: 600,
                  lineHeight: 1.35,
                  color: "brand.onNavy",
                  background: `linear-gradient(to top, ${brand.inkA82}, ${alpha(brand.blue875, 0)})`,
                  textShadow: `0 1px 2px ${brand.blackA22}`,
                }}
              >
                {photo.caption}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>

      {/* Kept from the removed "What you get" section: the homepage's only research-use statement. */}
      <Typography sx={{ mt: { xs: 3.5, md: 5 }, fontSize: 14, fontWeight: 700, color: "brand.onNavyMuted" }}>
        {ct("For laboratory research use only. Not for human or veterinary use.")}
      </Typography>
    </Section>
  )
}
