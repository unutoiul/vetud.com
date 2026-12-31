import Box from "@mui/material/Box"
import Skeleton from "@mui/material/Skeleton"
import Typography from "@mui/material/Typography"
import { Suspense } from "react"
import Section from "@/components/common/Section"
import ToolLink from "@/components/common/ToolLink"
import { kitIntroduction } from "@/components/kit/kit-copy"
import KitBuilder from "@/components/kit/KitBuilder"
import FaqAccordion, { type FaqItem } from "@/components/standards/FaqAccordion"
import { getPageLocalization } from "@/i18n/metadata"
import { getContentTranslator } from "@/i18n/server-content"
import { SITE } from "@/lib/config"
import { categoryFacets } from "@/lib/catalog-filters"
import { kitSupplies, kitVials } from "@/lib/kit"
import { getCurrentRegion } from "@/lib/medusa/current-region"
import { getKitTiers } from "@/lib/medusa/kit-offer"
import { listCatalogProducts, listCategories } from "@/lib/medusa/products"
import { storefrontMetadata } from "@/lib/storefront-seo"

const TITLE = "Build your own kit"

export async function generateMetadata() {
  const { country } = await getPageLocalization()
  return storefrontMetadata({
    country,
    path: "/build-your-own-kit",
    title: "Build your own kit: mix research vials | VETUD",
    description:
      "Put any research vials in one kit, in any mix of peptides and sizes, add BAC water and syringes, and see the total as you go. Laboratory research only.",
  })
}

const MIX: FaqItem = {
  question: "Can I mix different peptides in one kit?",
  answer: "Yes. Any peptide and any size sold as a vial can go in the same kit, or you can take ten of the same one.",
}

/** Only shown while a kit discount is running; the numbers are in the sentence at the top of the page. */
const DISCOUNT_FAQ: FaqItem[] = [
  {
    question: "What counts towards the kit discount?",
    answer:
      "Every research vial in your cart, whether you add it here or on its own page. Bacteriostatic water, syringes, pen kit boxes, dual-chamber vials and nasal sprays can be in the same order, but they don’t count and keep their own price.",
  },
  {
    question: "Do I need a code?",
    answer:
      "No. The discount comes off in your cart by itself, and changes if you add or take out vials. A discount code can be used on top.",
  },
  {
    question: "Can I take more than ten vials?",
    answer: "Yes. The highest discount applies to every vial in the cart, not just the first ten.",
  },
]

async function KitTitle() {
  const ct = await getContentTranslator()
  return (
    <Typography component="h1" variant="h2">
      {ct(TITLE)}
    </Typography>
  )
}

async function Kit() {
  const ct = await getContentTranslator()
  const { region } = await getCurrentRegion()
  const [catalog, categories, tiers] = await Promise.all([
    listCatalogProducts(region.id),
    listCategories(),
    getKitTiers(),
  ])
  const vials = kitVials(catalog)
  const used = new Set(vials.flatMap((product) => product.categories))
  return (
    <KitBuilder
      vials={vials}
      supplies={kitSupplies(catalog)}
      tiers={tiers}
      categories={categoryFacets(categories, catalog)
        .filter((category) => category.group === "theme" && used.has(category.handle))
        .map(({ handle, name }) => ({ handle, name }))}
      currencyCode={region.currency_code}
    >
      <KitTitle />
      <Typography sx={{ mt: 1.25, mb: { xs: 3, md: 4 }, maxWidth: 640, color: "text.secondary" }}>
        {kitIntroduction(ct, tiers)}
      </Typography>
    </KitBuilder>
  )
}

async function KitQuestions() {
  const tiers = await getKitTiers()
  return <FaqAccordion items={tiers.length ? [MIX, ...DISCOUNT_FAQ] : [MIX]} />
}

function KitSkeleton() {
  return (
    <Box
      sx={{
        display: "grid",
        alignItems: "start",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1fr) 400px" },
        gap: { xs: 4, lg: 5 },
      }}
    >
      <Box>
        <KitTitle />
        <Box sx={{ mt: 6, display: "grid", gridTemplateColumns: { sm: "repeat(2, minmax(0, 1fr))" }, gap: 1.5 }}>
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} variant="rounded" height={166} />
          ))}
        </Box>
      </Box>
      <Skeleton variant="rounded" height={420} sx={{ display: { xs: "none", lg: "block" } }} />
    </Box>
  )
}

export default async function BuildYourOwnKitPage() {
  const ct = await getContentTranslator()
  return (
    <>
      <Section tone="paper" sx={{ pt: { xs: 4, md: 6 }, pb: { xs: 6, md: 9 }, py: undefined }}>
        <Suspense fallback={<KitSkeleton />}>
          <Kit />
        </Suspense>
      </Section>
      <Section tone="white" tight>
        <Box sx={{ maxWidth: 860 }}>
          <Typography component="h2" variant="h3" sx={{ mb: 2.5 }}>
            {ct("Common questions")}
          </Typography>
          <Suspense fallback={<Skeleton variant="rounded" height={320} />}>
            <KitQuestions />
          </Suspense>
          <Box sx={{ mt: 3, maxWidth: 420 }}>
            <ToolLink href="/calculator" />
          </Box>
          <Typography sx={{ mt: 3, fontSize: 14, lineHeight: 1.7, color: "text.secondary" }}>
            {ct(SITE.ruoNotice)}
          </Typography>
        </Box>
      </Section>
    </>
  )
}
