import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import Image from "next/image"
import PeptideCalculator from "@/components/calculator/PeptideCalculator"
import Icon from "@/components/brand/Icon"
import { LocalizedNextLink } from "@/components/common/links"
import Section from "@/components/common/Section"
import ToolLink from "@/components/common/ToolLink"
import FaqAccordion, { type FaqItem } from "@/components/standards/FaqAccordion"
import { getPageLocalization } from "@/i18n/metadata"
import { getContentTranslator } from "@/i18n/server-content"
import { storefrontMetadata, storefrontUrl } from "@/lib/storefront-seo"

const TITLE = "Peptide calculator"
const DESCRIPTION =
  "Pick your vial, your BAC water and your amount. See how many U-100 syringe units or pen units that is, and how many syringes fill a 3 ml vial or pen cartridge."

export async function generateMetadata() {
  const { country } = await getPageLocalization()
  return storefrontMetadata({
    country,
    path: "/calculator",
    title: `${TITLE}: vial, pen and U-100 syringe units | VETUD`,
    description: DESCRIPTION,
  })
}

const SUPPLIES = [
  {
    title: "BAC water",
    text: "10 ml and 30 ml vials",
    href: "/products/bacteriostatic-water",
    image: "/images/products/bacteriostatic-water-vial.webp",
  },
  {
    title: "U-100 syringes",
    text: "Box of 10, 100 units each",
    href: "/products/u-100-syringes",
    image: "/images/products/u-100-syringes-box.webp",
  },
  {
    title: "The reusable pen",
    text: "How the pen kit works",
    href: "/dual-chamber-pen",
    image: "/images/products/dual-chamber-pen.webp",
  },
]

const FAQ: FaqItem[] = [
  {
    question: "What is a unit?",
    answer:
      "A mark on a U-100 syringe. There are 100 units in 1 ml, so 10 units is 0.1 ml. Standard pens for 3 ml cartridges use the same unit: one click is 0.01 ml.",
  },
  {
    question: "How many syringes fill a pen cartridge?",
    answer:
      "Three. A pen cartridge holds 3 ml and a full U-100 syringe holds 1 ml. Put the water in the peptide vial first and let the powder dissolve, then move the clear liquid into the cartridge.",
  },
  {
    question: "Do I need to fill a VETUD dual-chamber vial?",
    answer:
      "No. Its BAC water is already inside, in the second chamber. The pen option here is for an empty 3 ml cartridge that you fill yourself.",
  },
  {
    question: "Does more water make the peptide weaker?",
    answer:
      "The vial still holds the same amount of peptide. With more water the same amount takes more units, which is easier to measure. With less water it takes fewer.",
  },
  {
    question: "Does it work for every peptide?",
    answer:
      "Yes. Only the milligrams, the water and the amount matter, not the name on the label. If your size isn't a button, tap Other and type it.",
  },
  {
    question: "Which amount should I pick?",
    answer:
      "That isn't something we can suggest. Our products are supplied for laboratory research only, so the calculator just turns the numbers you pick into a volume.",
  },
]

export default async function CalculatorPage() {
  const ct = await getContentTranslator()
  const { country } = await getPageLocalization()
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: `VETUD ${ct(TITLE)}`,
    description: ct(DESCRIPTION),
    url: storefrontUrl(country, "/calculator"),
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any",
    offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
  }
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <Section tone="paper" sx={{ pt: { xs: 4, md: 6 }, pb: { xs: 6, md: 8 }, py: undefined }}>
        <Box sx={{ maxWidth: 1080, mx: "auto" }}>
          <Typography component="h1" variant="h2">
            {ct(TITLE)}
          </Typography>
          <Typography sx={{ mt: 1.25, mb: { xs: 3, md: 4 }, color: "text.secondary" }}>
            {ct("Tap your vial, your water and your amount. Read the units.")}
          </Typography>

          <PeptideCalculator />

          <Box
            component="ul"
            sx={{
              listStyle: "none",
              p: 0,
              m: 0,
              mt: 2,
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
              gap: 1.5,
            }}
          >
            {SUPPLIES.map((item) => (
              <li key={item.href}>
                <Box
                  component={LocalizedNextLink}
                  href={item.href}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    height: "100%",
                    p: 1.25,
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: "12px",
                    bgcolor: "brand.white",
                    color: "inherit",
                    textDecoration: "none",
                    transition: "border-color .15s",
                    "&:hover": { borderColor: "brand.blue" },
                  }}
                >
                  <Image
                    src={item.image}
                    alt=""
                    width={56}
                    height={56}
                    style={{ borderRadius: 8, objectFit: "cover", flexShrink: 0 }}
                  />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontSize: 15, fontWeight: 650, lineHeight: 1.4 }}>{ct(item.title)}</Typography>
                    <Typography sx={{ fontSize: 13, lineHeight: 1.45, color: "text.secondary" }}>
                      {ct(item.text)}
                    </Typography>
                  </Box>
                  <Icon name="arrowRight" sx={{ fontSize: 18, color: "brand.blue" }} />
                </Box>
              </li>
            ))}
          </Box>
          <Box sx={{ mt: 1.5 }}>
            <ToolLink href="/build-your-own-kit" />
          </Box>
        </Box>
      </Section>

      <Section tone="white" tight>
        <Box sx={{ maxWidth: 1080, mx: "auto" }}>
          <Typography component="h2" variant="h3" sx={{ mb: 2.5 }}>
            {ct("Common questions")}
          </Typography>
          <FaqAccordion items={FAQ} />
        </Box>
      </Section>
    </>
  )
}
