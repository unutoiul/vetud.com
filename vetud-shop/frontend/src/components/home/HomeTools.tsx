import type { HttpTypes } from "@medusajs/types"
import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import { getTranslations } from "next-intl/server"
import Image from "next/image"
import type { ReactNode } from "react"
import Icon from "@/components/brand/Icon"
import { MiniSyringe, VialDrawing } from "@/components/calculator/drawings"
import { ButtonLink } from "@/components/common/links"
import Section from "@/components/common/Section"
import { kitIntroduction } from "@/components/kit/kit-copy"
import { getContentTranslator } from "@/i18n/server-content"
import { KIT_ROW, KIT_SIZE, kitVials, type KitTier } from "@/lib/kit"
import { getKitTiers } from "@/lib/medusa/kit-offer"
import { brand } from "@/theme/tokens"

/** Slots shown with a vial in them; the rest are left open, so the picture reads as a kit being built. */
const FILLED = 7

/** The kit's two rows of five, as on the builder itself, with the shop's own vial photos. */
function KitPicture({ photos, steps }: { photos: string[]; steps: { min: number; vials: string; off: string }[] }) {
  return (
    <Box sx={{ display: "grid", gap: 1.5 }}>
      {Array.from({ length: KIT_SIZE / KIT_ROW }, (_, row) => {
        const step = steps.find((item) => item.min === (row + 1) * KIT_ROW)
        return (
          <Box key={row}>
            <Box
              aria-hidden
              sx={{ display: "grid", gridTemplateColumns: `repeat(${KIT_ROW}, minmax(0, 1fr))`, gap: 0.75 }}
            >
              {Array.from({ length: KIT_ROW }, (_, column) => {
                const photo = photos[row * KIT_ROW + column]
                return (
                  <Box
                    key={column}
                    sx={{
                      position: "relative",
                      display: "grid",
                      placeItems: "center",
                      aspectRatio: "4 / 5",
                      borderRadius: "8px",
                      overflow: "hidden",
                      ...(photo
                        ? { bgcolor: brand.white }
                        : { border: "1.5px dashed", borderColor: brand.whiteA45, color: brand.whiteA72 }),
                    }}
                  >
                    {photo ? (
                      <Image src={photo} alt="" fill sizes="80px" style={{ objectFit: "contain", padding: 4 }} />
                    ) : (
                      <Icon name="plus" sx={{ fontSize: 20 }} />
                    )}
                  </Box>
                )
              })}
            </Box>
            {step ? (
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 1,
                  mt: 0.75,
                  fontSize: 13.5,
                  fontWeight: 650,
                  lineHeight: 1.4,
                }}
              >
                <Box component="span" sx={{ color: "brand.onNavyMuted" }}>
                  {step.vials}
                </Box>
                <span>{step.off}</span>
              </Box>
            ) : null}
          </Box>
        )
      })}
    </Box>
  )
}

function ToolCard({
  id,
  title,
  text,
  action,
  children,
  navy,
}: {
  id: string
  title: string
  text: string
  /** The button; its click area covers the whole card. */
  action: ReactNode
  children: ReactNode
  navy?: boolean
}) {
  return (
    <Box
      component="article"
      aria-labelledby={id}
      sx={{
        position: "relative",
        display: "grid",
        // On phones the kit's picture gets the full width under its button; the small vial sits beside its text.
        gridTemplateColumns: {
          xs: navy ? "minmax(0, 1fr)" : "minmax(0, 1fr) auto",
          sm: navy ? "minmax(0, 1fr) minmax(0, 1.15fr)" : "minmax(0, 1fr) auto",
        },
        gridTemplateAreas: {
          xs: navy ? '"text" "action" "picture"' : '"text picture" "action action"',
          sm: '". picture" "text picture" "action picture" ". picture"',
        },
        // The empty rows above and below keep the words together, centred beside the picture.
        gridTemplateRows: { sm: "1fr auto auto 1fr" },
        columnGap: { xs: 2, sm: 4 },
        minWidth: 0,
        p: { xs: 2.5, md: 4 },
        borderRadius: "16px",
        border: "1px solid",
        borderColor: navy ? "brand.navy" : "divider",
        bgcolor: navy ? "brand.navy" : "brand.mintLight",
        color: navy ? "brand.onNavy" : "text.primary",
        "& .tool-action": { whiteSpace: "nowrap" },
        "& .tool-action::after": { content: '""', position: "absolute", inset: 0, borderRadius: "16px" },
      }}
    >
      <Box sx={{ gridArea: "text", minWidth: 0 }}>
        <Typography id={id} component="h2" variant="h3" sx={{ fontSize: { xs: 26, md: 30 }, textWrap: "balance" }}>
          {title}
        </Typography>
        <Typography sx={{ mt: 1.25, lineHeight: 1.65, color: navy ? "brand.onNavyMuted" : "text.secondary" }}>
          {text}
        </Typography>
      </Box>
      <Box sx={{ gridArea: "action", mt: 2.5 }}>{action}</Box>
      <Box sx={{ gridArea: "picture", alignSelf: "center", minWidth: 0, mt: { xs: navy ? 3 : 0, sm: 0 } }}>
        {children}
      </Box>
    </Box>
  )
}

/**
 * The shop's two tools near the top of the homepage: the kit builder, shown as a kit being filled, and
 * the peptide calculator. The discount steps are the ones running in Admin > Promotions; with none, the
 * card sells the kit without a promise.
 */
export default async function HomeTools({ products }: { products: HttpTypes.StoreProduct[] }) {
  const [ct, t, tiers] = await Promise.all([getContentTranslator(), getTranslations("Common"), getKitTiers()])
  const photos = kitVials(products)
    .flatMap((product) => product.image ?? [])
    .slice(0, FILLED)
  const percent = (tier: KitTier) =>
    new Intl.NumberFormat(ct.locale, { style: "percent" }).format(tier.percent_off / 100)
  const steps = tiers.map((tier) => ({
    min: tier.min_vials,
    vials: ct.template("{v0} vials", { v0: tier.min_vials }),
    off: ct.template("{v0} off every vial", { v0: percent(tier) }, { translateValues: false }),
  }))

  return (
    <Section
      tone="white"
      aria-label={ct("Shop tools")}
      sx={{ pt: { xs: 4, md: 6 }, pb: { xs: 0, md: 1 }, py: undefined }}
    >
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 7fr) minmax(0, 5fr)" },
          gap: { xs: 2, md: 2.5 },
        }}
      >
        <ToolCard
          navy
          id="home-kit-title"
          title={t("kit")}
          text={kitIntroduction(ct, tiers)}
          action={
            <ButtonLink
              href="/build-your-own-kit"
              className="tool-action"
              variant="contained"
              endIcon={<Icon name="arrowRight" />}
              sx={{ bgcolor: brand.white, color: "brand.navy", "&:hover": { bgcolor: "brand.mint" } }}
            >
              {ct("Start your kit")}
            </ButtonLink>
          }
        >
          <KitPicture photos={photos} steps={steps} />
        </ToolCard>
        <ToolCard
          id="home-calculator-title"
          title={t("calculator")}
          text={ct("Tap your vial, your water and your amount. Read the units.")}
          action={
            <ButtonLink
              href="/calculator"
              className="tool-action"
              variant="contained"
              endIcon={<Icon name="arrowRight" />}
            >
              {ct("Open the calculator")}
            </ButtonLink>
          }
        >
          <Box aria-hidden sx={{ display: "flex", alignItems: "flex-end", gap: 1 }}>
            <Box sx={{ width: { xs: 84, sm: 128 }, height: { xs: 107, sm: 164 } }}>
              <VialDrawing waterMl={2} text="10 mg" label="" />
            </Box>
            {/* Left out where the card is narrow: phones, and beside the kit on small laptops. */}
            <Box
              sx={{ display: { xs: "none", sm: "grid", lg: "none", xl: "grid" }, width: 76, gap: 1.25, pb: 1.25 }}
            >
              <MiniSyringe />
              <MiniSyringe />
            </Box>
          </Box>
        </ToolCard>
      </Box>
    </Section>
  )
}
