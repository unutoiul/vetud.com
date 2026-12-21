"use client"

import Box from "@mui/material/Box"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { CARRIER_LOGOS, carriersFor, type Carrier } from "@/lib/carriers"

/** The logos of the couriers that deliver to a country; nothing where we don't name one. */
export default function CarrierLogos({ country }: { country: string | null | undefined }) {
  const t = useTranslations("Checkout")
  const carriers = carriersFor(country)
  if (!carriers.length) return null
  return (
    <Stack direction="row" useFlexGap spacing={1.25} sx={{ alignItems: "center", flexWrap: "wrap", mb: 2 }}>
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {t("couriers")}
      </Typography>
      <CarrierBadges carriers={carriers} label={t("couriers")} />
    </Stack>
  )
}

/** The couriers' logos, each in a white tile; `scale` shrinks them for tight spots such as the homepage hero. */
export function CarrierBadges({ carriers, label, scale = 1 }: { carriers: Carrier[]; label: string; scale?: number }) {
  return (
    <Box
      component="ul"
      aria-label={label}
      sx={{ display: "flex", flexWrap: "wrap", gap: 1, p: 0, m: 0, listStyle: "none" }}
    >
      {carriers.map((carrier) => {
        const logo = CARRIER_LOGOS[carrier]
        return (
          <Box
            component="li"
            key={carrier}
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 72 * scale,
              height: 40 * scale,
              border: "1px solid",
              borderColor: "divider",
              borderRadius: "8px",
              bgcolor: "brand.white",
            }}
          >
            <Image
              src={`/carriers/${carrier}.svg`}
              alt={logo.name}
              width={Math.round(logo.width * scale)}
              height={Math.round(logo.height * scale)}
              style={{ display: "block", objectFit: "contain" }}
            />
          </Box>
        )
      })}
    </Box>
  )
}
