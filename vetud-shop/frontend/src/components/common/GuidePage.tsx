import Box from "@mui/material/Box"
import Grid from "@mui/material/Grid"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import type { Guide, GuideSection } from "@/content/guides"
import { getPageLocalization } from "@/i18n/metadata"
import { getContentTranslator } from "@/i18n/server-content"
import { storefrontUrl } from "@/lib/storefront-seo"
import FaqAccordion from "../standards/FaqAccordion"
import { AppLink, ButtonLink } from "./links"
import PageHeader from "./PageHeader"
import Section from "./Section"

async function SectionItems({ items, layout }: Required<Pick<GuideSection, "items" | "layout">>) {
  const ct = await getContentTranslator()
  const steps = layout === "steps"
  return (
    <Box
      component={steps ? "ol" : "ul"}
      sx={{
        listStyle: "none",
        p: 0,
        m: 0,
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: steps ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))" },
        columnGap: 5,
      }}
    >
      {items.map((item, index) => (
        <Box
          component="li"
          key={item.title}
          sx={{ display: "flex", gap: 2.5, py: 2.5, borderTop: "1px solid", borderColor: "brand.lineStrong" }}
        >
          {steps ? (
            <Typography variant="mono" aria-hidden sx={{ color: "secondary.main", pt: "4px" }}>
              {index + 1}
            </Typography>
          ) : null}
          <Box>
            <Typography variant="h6" component="h3">
              {ct(item.title)}
            </Typography>
            <Typography sx={{ mt: 0.75, color: "text.secondary", lineHeight: 1.7 }}>{ct(item.text)}</Typography>
          </Box>
        </Box>
      ))}
    </Box>
  )
}

/** One of the information pages in content/guides.ts. */
export default async function GuidePage({ guide }: { guide: Guide }) {
  const ct = await getContentTranslator()
  const { country, locale } = await getPageLocalization()
  const url = storefrontUrl(country, guide.path)
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        url,
        inLanguage: locale,
        mainEntity: guide.faq.map(({ question, answer }) => ({
          "@type": "Question",
          name: ct(question),
          acceptedAnswer: { "@type": "Answer", text: ct(answer) },
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#breadcrumbs`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "VETUD", item: storefrontUrl(country) },
          { "@type": "ListItem", position: 2, name: ct(guide.title), item: url },
        ],
      },
    ],
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <PageHeader eyebrow={guide.eyebrow} title={guide.title} description={guide.intro}>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          sx={{ alignItems: { xs: "stretch", sm: "center" } }}
        >
          {guide.actions.map((action, index) => (
            <ButtonLink key={action.href} href={action.href} variant={index ? "outlined" : "contained"} size="large">
              {ct(action.label)}
            </ButtonLink>
          ))}
        </Stack>
      </PageHeader>

      {guide.sections.map((section, index) => (
        <Section key={section.id} id={section.id} tone={index % 2 ? "paper" : "white"} tight>
          <Grid container spacing={{ xs: 2.5, md: 8 }}>
            <Grid size={{ xs: 12, md: 4 }}>
              <Typography variant="h4" component="h2" sx={{ textWrap: "balance" }}>
                {ct(section.title)}
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, md: 8 }}>
              <Stack spacing={2.5}>
                {section.text?.map((paragraph) => (
                  <Typography key={paragraph} sx={{ maxWidth: 680, fontSize: 17, lineHeight: 1.75 }}>
                    {ct(paragraph)}
                  </Typography>
                ))}
                {section.items ? <SectionItems items={section.items} layout={section.layout ?? "cards"} /> : null}
                {section.link ? (
                  <AppLink
                    href={section.link.href}
                    sx={{
                      alignSelf: "flex-start",
                      display: "inline-flex",
                      alignItems: "center",
                      minHeight: 44,
                      fontWeight: 600,
                    }}
                  >
                    {ct(section.link.label)}
                  </AppLink>
                ) : null}
              </Stack>
            </Grid>
          </Grid>
        </Section>
      ))}

      <Section tone={guide.sections.length % 2 ? "paper" : "white"} tight>
        <Grid container spacing={{ xs: 2.5, md: 8 }}>
          <Grid size={{ xs: 12, md: 4 }}>
            <Typography variant="h4" component="h2">
              {ct("Common questions")}
            </Typography>
          </Grid>
          <Grid size={{ xs: 12, md: 8 }}>
            <FaqAccordion items={guide.faq} />
          </Grid>
        </Grid>
      </Section>

      <Section tone="wash" tight>
        <Stack
          direction={{ xs: "column", md: "row" }}
          spacing={3}
          sx={{ alignItems: { md: "center" }, justifyContent: "space-between" }}
        >
          <Box>
            <Typography variant="h4" component="h2">
              {ct(guide.closing.title)}
            </Typography>
            <Typography sx={{ mt: 1, color: "text.secondary" }}>{ct(guide.closing.text)}</Typography>
          </Box>
          <ButtonLink href={guide.closing.href} variant="contained" size="large" sx={{ flexShrink: 0 }}>
            {ct(guide.closing.label)}
          </ButtonLink>
        </Stack>
      </Section>
    </>
  )
}
