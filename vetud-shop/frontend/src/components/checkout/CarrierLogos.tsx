"use client"

import Box from "@mui/material/Box"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { CARRIER_LOGOS, carriersFor } from "@/lib/carriers"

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
      <Box
        component="ul"
        aria-label={t("couriers")}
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
                width: 72,
                height: 40,
                border: "1px solid",
                borderColor: "divider",
                borderRadius: "8px",
                bgcolor: "brand.white",
              }}
            >
              <Image
                src={`/carriers/${carrier}.svg`}
                alt={logo.name}
                width={logo.width}
                height={logo.height}
                style={{ display: "block", objectFit: "contain" }}
              />
            </Box>
          )
        })}
      </Box>
    </Stack>
  )
}
