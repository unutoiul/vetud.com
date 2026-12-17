import type { HttpTypes } from "@medusajs/types"
import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import Icon, { type IconName } from "@/components/brand/Icon"
import { AppLink } from "@/components/common/links"
import Section from "@/components/common/Section"
import { getContentTranslator } from "@/i18n/server-content"
import { getMoney } from "@/lib/money-server"
import { shipsFromUsWarehouse } from "@/lib/warehouses"

type Group = { icon: IconName; title: string; claims: string[]; link: { href: string; label: string } }

/**
 * The shop's own statements about its products and delivery, in the owner's wording (2026-12-17), so that
 * anything an advert or email says can be found on the site. Change a statement only when the fact changes.
 */
export default async function ProductFacts({
  region,
  countryCode,
}: {
  region: HttpTypes.StoreRegion
  countryCode: string
}) {
  const [ct, money] = await Promise.all([getContentTranslator(), getMoney()])
  // The same live amount as the trust bar: $200 today, set in Admin > Free shipping.
  const threshold =
    typeof region.metadata?.free_shipping_threshold === "number" ? region.metadata.free_shipping_threshold : 0
  const groups: Group[] = [
    {
      icon: "flask",
      title: ct("Purity and lot records"),
      claims: [
        ct("99% purity, HPLC + MS verified, with lot-specific documentation."),
        ct("Send us your lot number to request its batch date, purity result, and certificate of analysis."),
      ],
      link: { href: "/contact?subject=COA%20request", label: ct("Request a certificate") },
    },
    {
      icon: "package",
      title: ct("The dual-chamber pen"),
      claims: [
        ct("One reusable pen. Replace only the cartridge."),
        ct("Peptide and BAC water remain in separate chambers until the cartridge is used."),
        ct("Choose a complete pen kit, a cartridge refill, or a standard research vial."),
      ],
      link: { href: "/dual-chamber-pen", label: ct("See how the pen works") },
    },
    {
      icon: "truck",
      title: ct("Delivery"),
      claims: [
        ...(shipsFromUsWarehouse(countryCode)
          ? [
              ct("Ships in 1–2 business days from our US warehouse, with tracked delivery."),
              ct("Shipped within the US, so there are no customs or import fees."),
            ]
          : [ct("Ships in 1–2 business days from our EU and US warehouses, with tracked delivery.")]),
        ...(threshold > 0
          ? [
              ct.template(
                "Free shipping on orders over {v0}.",
                { v0: money(threshold, region.currency_code, { whole: true }) },
                { translateValues: false },
              ),
            ]
          : []),
      ],
      link: { href: "/legal/shipping", label: ct("Shipping policy") },
    },
  ]

  return (
    <Section tone="paper" tight aria-labelledby="product-facts-title">
      <Typography
        id="product-facts-title"
        variant="h3"
        component="h2"
        sx={{ fontSize: { xs: 26, md: 32 }, mb: { xs: 2.5, md: 4 } }}
      >
        {ct("What you get with VETUD")}
      </Typography>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "repeat(3, minmax(0, 1fr))" },
          gap: { xs: 1.5, md: 2.5 },
        }}
      >
        {groups.map((group) => (
          <Box
            key={group.icon}
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              p: { xs: 2.5, lg: 3.5 },
              bgcolor: "background.paper",
              border: "1px solid",
              borderColor: "divider",
              borderRadius: 1,
            }}
          >
            <Box
              sx={{
                display: "grid",
                placeItems: "center",
                width: 44,
                height: 44,
                borderRadius: "12px",
                bgcolor: "brand.mintWash",
                color: "brand.navy",
              }}
            >
              <Icon name={group.icon} sx={{ fontSize: 23 }} />
            </Box>
            <Typography component="h3" sx={{ mt: 2, fontSize: 18, fontWeight: 700, lineHeight: 1.35 }}>
              {group.title}
            </Typography>
            <Box component="ul" sx={{ listStyle: "none", m: 0, mt: 1.5, mb: 1.5, p: 0, display: "grid", gap: 1.25 }}>
              {group.claims.map((claim) => (
                <Box component="li" key={claim} sx={{ display: "flex", alignItems: "flex-start", gap: 1.25 }}>
                  <Icon name="check" sx={{ fontSize: 18, mt: "3px", flexShrink: 0, color: "secondary.main" }} />
                  <Typography sx={{ fontSize: 15, lineHeight: 1.6, color: "text.secondary" }}>{claim}</Typography>
                </Box>
              ))}
            </Box>
            <AppLink
              href={group.link.href}
              sx={{
                mt: "auto",
                display: "inline-flex",
                alignItems: "center",
                gap: 1,
                minHeight: 44,
                color: "secondary.main",
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              {group.link.label}
              <Icon name="arrowRight" sx={{ fontSize: 17 }} />
            </AppLink>
          </Box>
        ))}
      </Box>
      <Typography sx={{ mt: { xs: 2.5, md: 3 }, fontSize: 14, fontWeight: 700, lineHeight: 1.6 }}>
        {ct("For laboratory research use only. Not for human or veterinary use.")}
      </Typography>
    </Section>
  )
}
