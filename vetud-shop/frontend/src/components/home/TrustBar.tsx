import type { HttpTypes } from "@medusajs/types"
import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import Icon from "@/components/brand/Icon"
import { getContentTranslator } from "@/i18n/server-content"
import { SITE, WHATSAPP } from "@/lib/config"
import { getMoney } from "@/lib/money-server"
import { shipsFromUsWarehouse } from "@/lib/warehouses"
import { gutter } from "@/theme/tokens"

type Fact = { icon: "truck" | "document" | "package" | "lock" | "support"; title: string; detail: string }

/**
 * Four plain facts under the homepage hero, each one stated in the shipping policy, the standards
 * page or the site settings: dispatch time and warehouses, lab testing, free shipping, contact.
 * Warehouses in the EU and the US (US orders ship from the US one), and HPLC + MS testing: the
 * owner's facts (2026-12-18).
 */
export default async function TrustBar({ region, countryCode }: { region: HttpTypes.StoreRegion; countryCode: string }) {
  const [ct, money] = await Promise.all([getContentTranslator(), getMoney()])
  const threshold =
    typeof region.metadata?.free_shipping_threshold === "number" ? region.metadata.free_shipping_threshold : 0
  const facts: Fact[] = [
    {
      icon: "truck",
      title: ct("Ships in 1–2 business days"),
      detail: shipsFromUsWarehouse(countryCode) ? ct("From our US warehouse") : ct("From our EU and US warehouses"),
    },
    { icon: "document", title: ct("HPLC + MS verified"), detail: ct("Certificate of analysis for every lot") },
    threshold > 0
      ? {
          icon: "package",
          title: ct.template(
            "Free shipping over {v0}",
            { v0: money(threshold, region.currency_code, { whole: true }) },
            { translateValues: false },
          ),
          detail: ct("Applied automatically at checkout"),
        }
      : { icon: "lock", title: ct("Secure checkout"), detail: ct("Your payment details are encrypted") },
    {
      icon: "support",
      title: ct(WHATSAPP.number ? "Help on WhatsApp and email" : "Help by email"),
      detail: SITE.email,
    },
  ]
  return (
    <Box
      component="section"
      aria-label={ct("Shipping and service")}
      sx={{ bgcolor: "background.paper", borderBottom: "1px solid", borderColor: "divider", px: gutter }}
    >
      <Box
        component="ul"
        sx={{
          maxWidth: 1360,
          mx: "auto",
          my: 0,
          p: 0,
          listStyle: "none",
          display: "grid",
          gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", lg: "repeat(4, minmax(0, 1fr))" },
        }}
      >
        {facts.map((fact, index) => (
          <Box
            component="li"
            key={fact.icon}
            sx={{
              display: "flex",
              alignItems: "flex-start",
              gap: 1.5,
              minWidth: 0,
              py: { xs: 2, md: 2.5 },
              // Hairlines between the facts: a cross on phones (2 × 2), vertical lines on wide screens.
              pl: { xs: index % 2 ? 2 : 0, lg: index ? 3 : 0 },
              pr: { xs: index % 2 ? 0 : 2, lg: index === facts.length - 1 ? 0 : 3 },
              borderLeft: { xs: index % 2 ? "1px solid" : "none", lg: index ? "1px solid" : "none" },
              borderTop: { xs: index > 1 ? "1px solid" : "none", lg: "none" },
              borderColor: "divider",
            }}
          >
            <Icon name={fact.icon} sx={{ fontSize: 22, color: "brand.navy", mt: 0.25, flexShrink: 0 }} />
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: 14, fontWeight: 700, lineHeight: 1.4, color: "text.primary" }}>
                {fact.title}
              </Typography>
              <Typography
                sx={{ fontSize: 13, lineHeight: 1.5, color: "text.secondary", overflowWrap: "anywhere", mt: 0.25 }}
              >
                {fact.detail}
              </Typography>
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  )
}
