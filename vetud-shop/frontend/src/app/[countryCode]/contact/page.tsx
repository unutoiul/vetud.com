import { localizeMetadata } from "@/i18n/metadata"
import { storefrontAlternates } from "@/lib/storefront-seo"
import { getContentTranslator } from "@/i18n/server-content"
import {
  ClockIcon as AccessTimeOutlinedIcon,
  DocumentIcon as DescriptionOutlinedIcon,
  MailIcon as MailOutlineIcon,
  SendIcon,
} from "@/components/brand/Icon"
import Grid from "@mui/material/Grid"
import Paper from "@mui/material/Paper"
import Skeleton from "@mui/material/Skeleton"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { Suspense } from "react"
import ContactForm from "@/components/contact/ContactForm"
import PageHeader from "@/components/common/PageHeader"
import Section from "@/components/common/Section"
import { SITE, TELEGRAM, telegramHref } from "@/lib/config"
import { brand } from "@/theme/tokens"

export async function generateMetadata(): Promise<Metadata> {
  return localizeMetadata({
    alternates: await storefrontAlternates("/contact"),
    title: "Contact",
    description: "Questions about a product, a lot or an order? Write to the Vetud team.",
  })
}

export default async function ContactPage() {
  const ct = await getContentTranslator()
  const t = await getTranslations("Pages")
  const details = [
    { icon: MailOutlineIcon, title: "Email", body: <a href={`mailto:${SITE.email}`}>{ct(SITE.email)}</a> },
    ...(TELEGRAM.username.trim()
      ? [
          {
            icon: SendIcon,
            title: "Telegram",
            body: (
              <a href={telegramHref()} target="_blank" rel="noopener">
                @{TELEGRAM.username.replace(/^@/, "")}
              </a>
            ),
          },
        ]
      : []),
    { icon: AccessTimeOutlinedIcon, title: t("response"), body: t("responseText") },
    {
      icon: DescriptionOutlinedIcon,
      title: "Looking for a COA?",
      body: "Write to us with the lot number printed on your packaging and we send the available certificate by email.",
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow={ct("Contact")}
        title={ct("People behind the science.")}
        description={ct(
          "Questions about a product, a lot or an order reach a real person. Include your order or lot number for the fastest answer.",
        )}
      />
      <Section tone="white">
        <Grid container spacing={{ xs: 5, md: 8 }}>
          <Grid size={{ xs: 12, md: 7.5 }}>
            <Typography variant="h4" component="h2" sx={{ mb: 1 }}>
              {t("write")}
            </Typography>
            <Typography sx={{ color: "text.secondary", mb: 3 }}>{t("writeHelp")}</Typography>
            <Suspense fallback={<Skeleton variant="rounded" height={420} />}>
              <ContactForm />
            </Suspense>
          </Grid>
          <Grid size={{ xs: 12, md: 4.5 }}>
            <Stack spacing={2}>
              {details.map(({ icon: Icon, title, body }) => (
                <Paper
                  key={title}
                  variant="outlined"
                  sx={{ p: 3, display: "flex", gap: 2, bgcolor: brand.slate25, borderRadius: 3 }}
                >
                  <Icon sx={{ color: "secondary.main", mt: "2px", flexShrink: 0 }} />
                  <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                    <Typography sx={{ fontWeight: 700 }}>{ct(title)}</Typography>
                    <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
                      {ct(body)}
                    </Typography>
                  </div>
                </Paper>
              ))}
            </Stack>
          </Grid>
        </Grid>
      </Section>
    </>
  )
}
