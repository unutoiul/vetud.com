import { localizeMetadata } from "@/i18n/metadata"
import { storefrontAlternates } from "@/lib/storefront-seo"
import { useContentTranslator } from "@/i18n/use-content-translator"
import {
  CheckIcon,
  DocumentIcon as DescriptionOutlinedIcon,
  PackageIcon as Inventory2OutlinedIcon,
  SupportIcon as SupportAgentOutlinedIcon,
  SlidersIcon as TuneOutlinedIcon,
} from "@/components/brand/Icon"
import Box from "@mui/material/Box"
import Grid from "@mui/material/Grid"
import Paper from "@mui/material/Paper"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import type { Metadata } from "next"
import FaqAccordion, { type FaqItem } from "@/components/standards/FaqAccordion"
import PageHeader from "@/components/common/PageHeader"
import Section from "@/components/common/Section"
import SectionHeading from "@/components/common/SectionHeading"
import StandardsAccordion from "@/components/home/StandardsAccordion"
import { brand } from "@/theme/tokens"

export async function generateMetadata(): Promise<Metadata> {
  return localizeMetadata({
    alternates: await storefrontAlternates("/standards"),
    title: "Our standards",
    description: "How Vetud documents, describes, packs and supports every research material it sells.",
  })
}

const PRINCIPLES = [
  {
    icon: DescriptionOutlinedIcon,
    title: "Traceability",
    text: "Each product is identified by the lot number on its packaging. Send it to us to request the available analytical documentation.",
  },
  {
    icon: TuneOutlinedIcon,
    title: "Transparency",
    text: "Specifications are stated plainly: form, purity target, storage. No claims about effects.",
  },
  {
    icon: Inventory2OutlinedIcon,
    title: "Careful handling",
    text: "Protective packaging, product-specific storage information and tracked shipping from our EU and US warehouses.",
  },
  {
    icon: SupportAgentOutlinedIcon,
    title: "Real support",
    text: "Questions about lots, storage or orders go to people who can answer them.",
  },
]

const LISTING_CHECKLIST = [
  "Product code and category",
  "Physical form and purity target",
  "HPLC + MS verified: HPLC for purity, mass spectrometry for identity",
  "Storage conditions",
  "Every amount available, priced for your region",
  "Live stock status",
  "Certificate of analysis on request",
  "Clear research-use-only labelling",
]

const FAQ: FaqItem[] = [
  {
    question: "Who are your products for?",
    answer:
      "Our catalog is intended for qualified researchers and laboratories. All products are sold for in-vitro laboratory research only. They are not for human or veterinary use, and we do not provide dosing or usage guidance.",
  },
  {
    question: "How do I pay?",
    answer:
      "You need an account to order. At checkout you choose from the payment methods offered for your region. For bank transfer, we reserve the stock and email the transfer details and your order number as the payment reference. We ship once payment is confirmed.",
  },
  {
    question: "When will my order ship?",
    answer:
      "Paid orders ship within 1–2 business days from our warehouses in the EU and the US; orders to the United States ship from our US warehouse. Standard delivery takes 3–5 business days and express 1–2 business days. You receive a tracking link by email when the parcel ships.",
  },
  {
    question: "How is purity tested?",
    answer:
      "Our products are HPLC + MS verified. High-performance liquid chromatography (HPLC) measures purity, and mass spectrometry (MS) confirms that the material is the compound on the label. Send us your lot number to request its purity result and certificate of analysis.",
  },
  {
    question: "How do I get a certificate of analysis?",
    answer:
      "Use the contact form and include the lot number printed on your packaging. We send the available certificate by email.",
  },
  {
    question: "How should materials be stored?",
    answer:
      "Storage and stability depend on the material. Follow the storage conditions and expiry date shown on the label and in the lot documentation.",
  },
  {
    question: "Can I return an order?",
    answer:
      "Sealed, unopened items can be returned within 14 days of delivery. For quality concerns, contact us with your order and lot number. See the returns and refund policies for details.",
  },
]

export default function StandardsPage() {
  const ct = useContentTranslator()
  return (
    <>
      <PageHeader
        eyebrow={ct("Our standards")}
        title={ct("Precision is a practice.")}
        description={ct(
          "Clear information is part of the material. These are the commitments behind every product we list.",
        )}
      />

      <Section tone="white">
        <Grid container spacing={2}>
          {PRINCIPLES.map(({ icon: Icon, title, text }, index) => (
            <Grid key={title} size={{ xs: 12, sm: 6, md: 3 }}>
              <Paper
                variant="outlined"
                sx={{ p: { xs: 3, md: 3.5 }, height: "100%", bgcolor: brand.slate25, borderRadius: 3 }}
              >
                <Stack direction="row" sx={{ justifyContent: "space-between", alignItems: "center", mb: 3 }}>
                  <Box
                    sx={{
                      width: 48,
                      height: 48,
                      bgcolor: brand.white,
                      border: "1px solid",
                      borderColor: "divider",
                      borderRadius: 2.5,
                      display: "grid",
                      placeItems: "center",
                      color: "secondary.main",
                    }}
                  >
                    <Icon fontSize="small" />
                  </Box>
                  <Typography variant="mono" sx={{ color: "text.secondary" }}>
                    {ct(String(index + 1).padStart(2, "0"))}
                  </Typography>
                </Stack>
                <Typography variant="h5" component="h2" sx={{ mb: 1 }}>
                  {ct(title)}
                </Typography>
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  {ct(text)}
                </Typography>
              </Paper>
            </Grid>
          ))}
        </Grid>
      </Section>

      <Section tone="wash">
        <Grid container spacing={{ xs: 5, md: 10 }}>
          <Grid size={{ xs: 12, md: 5 }}>
            <SectionHeading eyebrow={ct("How we work")} title={ct("From batch to bench.")} />
            <Typography sx={{ color: "text.secondary", mb: 3 }}>{ct("Every product page lists:")}</Typography>
            <Stack component="ul" spacing={1.25} sx={{ listStyle: "none", p: 0, m: 0 }}>
              {LISTING_CHECKLIST.map((item) => (
                <Stack component="li" key={item} direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                  <CheckIcon fontSize="small" sx={{ color: "secondary.main" }} />
                  <Typography>{ct(item)}</Typography>
                </Stack>
              ))}
            </Stack>
          </Grid>
          <Grid size={{ xs: 12, md: 7 }}>
            <StandardsAccordion />
          </Grid>
        </Grid>
      </Section>

      <Section tone="white">
        <Grid container spacing={{ xs: 4, md: 10 }}>
          <Grid size={{ xs: 12, md: 4 }}>
            <SectionHeading eyebrow={ct("FAQ")} title={ct("Good questions.")} />
          </Grid>
          <Grid size={{ xs: 12, md: 8 }}>
            <FaqAccordion items={FAQ} />
          </Grid>
        </Grid>
      </Section>
    </>
  )
}
