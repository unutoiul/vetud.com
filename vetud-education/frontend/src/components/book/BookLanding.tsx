import type { ReactNode } from "react"
import Box from "@mui/material/Box"
import { BOOK_CHAPTERS, BOOK_PEPTIDE_COUNT, BOOK_TOPICS } from "@/content/book"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { SITE } from "@/lib/config"
import { brand } from "@/theme/tokens"
import Icon from "../brand/Icon"
import { AppLink } from "../common/links"
import { BOOK } from "./book"
import BookScene from "./BookScene"

/** Layout breakpoint of this page (phones). */
const PHONE = "@media (max-width:759px)"
const SERIF = 'Georgia, "Times New Roman", serif'

const container = { width: "min(calc(100% - 2 * clamp(20px, 5vw, 72px)), 1184px)", mx: "auto" } as const
const heading = { m: 0, fontFamily: SERIF, fontWeight: 400, lineHeight: 1.08, letterSpacing: "-.046em" } as const
const h2 = { ...heading, fontSize: "clamp(34px, 3.45vw, 50px)" } as const
const h3 = { ...heading, fontSize: "clamp(26px, 2.4vw, 34px)" } as const
const body = { m: 0, color: "brand.slate625", lineHeight: 1.65 } as const
const numberBadge = {
  display: "grid",
  placeItems: "center",
  flex: "none",
  width: 30,
  height: 30,
  border: "1px solid",
  borderColor: "brand.slate225",
  borderRadius: "50%",
  color: "brand.teal725",
  fontSize: 13,
  fontWeight: 700,
} as const
const iconTile = {
  display: "grid",
  placeItems: "center",
  width: 44,
  height: 44,
  flex: "none",
  borderRadius: "12px",
  bgcolor: "brand.slate50",
  color: "brand.teal725",
} as const
const textLink = {
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  minHeight: 44,
  color: "brand.teal725",
  fontSize: 14,
  fontWeight: 700,
  textDecoration: "underline",
  textUnderlineOffset: "4px",
  textDecorationColor: brand.cyan,
  "&:hover": { textDecorationColor: "currentColor" },
  "& svg": { fontSize: 18 },
} as const

export default function BookLanding({ buyBox }: { buyBox: ReactNode }) {
  const ct = useContentTranslator()
  const steps = [
    { title: ct("Pay once"), text: ct("Enter your email address and pay securely with Stripe.") },
    {
      title: ct("Check your email"),
      text: ct("Your download link arrives by email after payment. Stripe sends your receipt separately."),
    },
    {
      title: ct("Download and read"),
      text: ct("Save the PDF to your phone, tablet or computer. Keep the email to download it again."),
    },
  ]

  return (
    <Box component="article" aria-labelledby="book-title" sx={{ color: "brand.ink", bgcolor: "brand.white" }}>
      <Box
        component="section"
        sx={{
          ...container,
          display: "grid",
          gridTemplateAreas: `"art intro" "art purchase"`,
          gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
          columnGap: "clamp(32px, 6.2vw, 96px)",
          py: "clamp(36px, 4.5vw, 72px)",
          [PHONE]: {
            gridTemplateAreas: `"intro" "art" "purchase"`,
            gridTemplateColumns: "minmax(0, 1fr)",
            pt: "28px",
            pb: "36px",
            rowGap: "16px",
          },
        }}
      >
        <Box sx={{ gridArea: "intro", alignSelf: "end" }}>
          <Box
            component="p"
            sx={{
              m: 0,
              mb: "14px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              color: "brand.teal725",
              fontWeight: 650,
              fontSize: 14,
              "& svg": { fontSize: 18 },
              [PHONE]: { mb: "8px" },
            }}
          >
            <Icon name="document" />
            {ct("VETUD digital book")}
          </Box>
          <Box component="h1" id="book-title" sx={{ ...heading, fontSize: "clamp(43px, 4.4vw, 68px)" }}>
            {BOOK.title}
          </Box>
          <Box
            component="p"
            sx={{
              ...body,
              mt: "16px",
              maxWidth: "51ch",
              fontSize: "clamp(16px, 1.25vw, 19px)",
              [PHONE]: { mt: "10px" },
            }}
          >
            {ct(
              "A plain-language reference on 26 peptides and related compounds: what each one is, what studies found, the known side effects and what is still unknown.",
            )}
          </Box>
          <Box
            sx={{
              mt: "4px",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "2px 12px",
              [PHONE]: { mt: "12px" },
            }}
          >
            <Box
              component="a"
              href="#buy"
              sx={{
                display: "none",
                [PHONE]: { display: "inline-flex" },
                alignItems: "center",
                minHeight: 44,
                px: "14px",
                borderRadius: "8px",
                bgcolor: "brand.navy",
                color: "brand.white",
                fontSize: 14,
                fontWeight: 700,
                textDecoration: "none",
                "&:hover": { bgcolor: "brand.navyDeep" },
                "&:focus-visible": { outline: `3px solid ${brand.teal725}`, outlineOffset: 3 },
              }}
            >
              {ct("Buy the PDF")}
            </Box>
            <Box component="a" href="#contents" sx={textLink}>
              {ct("Inside the book")}
              <Icon name="chevronDown" />
            </Box>
          </Box>
        </Box>

        <Box
          component="figure"
          sx={{
            gridArea: "art",
            m: 0,
            display: "grid",
            alignSelf: "center",
            minWidth: 0,
            overflow: "hidden",
            isolation: "isolate",
            borderRadius: "18px",
            bgcolor: "brand.teal850",
          }}
        >
          <BookScene priority />
          <Box
            component="figcaption"
            aria-label={ct("The book at a glance")}
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              p: "18px 8px",
              textAlign: "center",
              "& > span": {
                display: "grid",
                gap: "3px",
                alignContent: "center",
                color: "brand.onNavyMuted",
                fontSize: 13,
                lineHeight: 1.35,
              },
              "& > span + span": { borderLeft: "1px solid", borderColor: "brand.whiteA16" },
              "& strong": { color: "brand.white", fontFamily: SERIF, fontWeight: 400, fontSize: 26, lineHeight: 1 },
              [PHONE]: {
                p: "9px 4px",
                "& > span": { gap: "1px", fontSize: 12 },
                "& strong": { fontSize: 20 },
              },
            }}
          >
            <span>
              <strong>{BOOK_PEPTIDE_COUNT}</strong>
              {ct("Peptides")}
            </span>
            <span>
              <strong>{BOOK_TOPICS.length}</strong>
              {ct("Topics")}
            </span>
            <span>
              <strong>PDF</strong>
              {ct("Format")}
            </span>
          </Box>
        </Box>

        <Box id="buy" tabIndex={-1} sx={{ gridArea: "purchase", alignSelf: "start", pt: "15px", [PHONE]: { pt: 0 } }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "4px 16px",
              pt: "20px",
              borderTop: "1px solid",
              borderColor: "brand.slate125",
              color: "brand.slate625",
              fontSize: 14,
            }}
          >
            <Box component="strong" sx={{ color: "brand.ink", fontSize: 32, letterSpacing: "-.04em", lineHeight: 1.1 }}>
              {BOOK.price}{" "}
              <Box component="small" sx={{ fontSize: 12, fontWeight: 600, letterSpacing: 0 }}>
                USD
              </Box>
            </Box>
            <span>{ct("One-time payment, tax included")}</span>
          </Box>
          {buyBox}
        </Box>
      </Box>

      <Box
        component="section"
        id="contents"
        aria-labelledby="contents-title"
        sx={{ py: "clamp(46px, 6vw, 84px)", borderTop: "1px solid", borderColor: "brand.slate125" }}
      >
        <Box sx={container}>
          <Box component="h2" id="contents-title" sx={h2}>
            {ct("Inside the book")}
          </Box>
          <Box
            component="p"
            sx={{
              ...body,
              mt: "16px",
              maxWidth: "62ch",
              fontSize: "clamp(16px, 1.2vw, 18px)",
              [PHONE]: { mt: "10px" },
            }}
          >
            {ct(
              "26 guides, one for each compound, and a separate section on nasal sprays. Some of the compounds are prescription medicines. Others are experimental and not approved for people. Each guide says which, and separates what published studies did from what people do in practice.",
            )}
          </Box>

          <Box component="h3" sx={{ ...h3, mt: "clamp(30px, 3.4vw, 46px)" }}>
            {ct("What every guide covers")}
          </Box>
          <Box
            component="ol"
            sx={{
              m: "18px 0 0",
              p: 0,
              listStyle: "none",
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: "12px",
              "@media (max-width:1023px)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
              [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)", gap: "8px" },
            }}
          >
            {BOOK_CHAPTERS.map((chapter, index) => (
              <Box
                component="li"
                key={chapter.title}
                sx={{
                  display: "flex",
                  gap: "14px",
                  alignItems: "flex-start",
                  p: "18px 18px 20px",
                  border: "1px solid",
                  borderColor: "brand.slate125",
                  borderRadius: "14px",
                  [PHONE]: { p: "14px 14px 16px", gap: "12px" },
                }}
              >
                <Box component="span" aria-hidden="true" sx={numberBadge}>
                  {index + 1}
                </Box>
                <div>
                  <Box component="h4" sx={{ m: 0, fontSize: 17, fontWeight: 650, lineHeight: "30px" }}>
                    {ct(chapter.title)}
                  </Box>
                  <Box component="p" sx={{ ...body, mt: "2px", fontSize: 14, lineHeight: 1.55 }}>
                    {ct(chapter.text)}
                  </Box>
                </div>
              </Box>
            ))}
          </Box>
        </Box>

        <Box
          sx={{
            ...container,
            mt: "clamp(40px, 5vw, 72px)",
            display: "grid",
            gridTemplateColumns: "minmax(0, .85fr) minmax(0, 1.65fr)",
            gap: "clamp(32px, 6vw, 90px)",
            [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)", gap: "18px" },
          }}
        >
          <div>
            <Box component="h3" sx={h3}>
              {ct("The seven topics")}
            </Box>
            <Box component="p" sx={{ ...body, mt: "12px", maxWidth: "34ch", [PHONE]: { mt: "8px", maxWidth: "50ch" } }}>
              {ct("How the 26 guides are grouped in the book.")}
            </Box>
          </div>
          <Box
            component="ul"
            sx={{ m: 0, p: 0, listStyle: "none", borderTop: "1px solid", borderColor: "brand.slate125" }}
          >
            {BOOK_TOPICS.map((topic) => (
              <Box
                component="li"
                key={topic.id}
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: "16px",
                  p: "14px 4px",
                  lineHeight: 1.4,
                  borderBottom: "1px solid",
                  borderColor: "brand.slate125",
                  [PHONE]: { gap: "12px", p: "11px 0" },
                }}
              >
                <Box component="span" sx={{ ...iconTile, "& svg": { fontSize: 22 } }}>
                  <Icon name={topic.icon} />
                </Box>
                <Box
                  component="span"
                  sx={{
                    flex: 1,
                    minWidth: 0,
                    fontSize: "clamp(16px, 1.4vw, 20px)",
                    fontWeight: 650,
                    [PHONE]: { fontSize: 16 },
                  }}
                >
                  {ct(topic.title)}
                </Box>
                <Box
                  component="span"
                  sx={{
                    fontSize: 13,
                    fontVariantNumeric: "tabular-nums",
                    color: "brand.slate625",
                    whiteSpace: "nowrap",
                  }}
                >
                  {topic.guides === 1
                    ? ct("1 guide")
                    : ct.template("{v0} guides", { v0: topic.guides }, { translateValues: false })}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>

        {/* Who publishes the book and what it is not. Google asks advertisers not to leave out their identity
            or affiliations, so the shop is stated here in words, without a link or an offer. */}
        <Box
          component="aside"
          aria-labelledby="book-notice-title"
          sx={{
            ...container,
            mt: "clamp(32px, 4vw, 56px)",
            p: "clamp(20px, 2.6vw, 32px)",
            borderRadius: "14px",
            bgcolor: "brand.mintWash",
          }}
        >
          <Box component="h3" id="book-notice-title" sx={{ m: 0, fontSize: 18, fontWeight: 650, lineHeight: 1.4 }}>
            {ct("Before you buy")}
          </Box>
          <Box component="p" sx={{ ...body, mt: "8px", maxWidth: "80ch", fontSize: 15 }}>
            {ct(
              "This book is general education for adults. It is not medical advice and not a recommendation to use any compound. Talk to a doctor before making any decision about your health or a medicine.",
            )}{" "}
            <AppLink href="/legal/disclaimer" sx={{ color: "brand.teal725", textDecoration: "underline" }}>
              {ct("Read the medical disclaimer")}
            </AppLink>
          </Box>
          <Box component="p" sx={{ ...body, mt: "10px", maxWidth: "80ch", fontSize: 15 }}>
            {ct(
              "Published by Vetud LTD, 120 Kings Road, London SW6 3BX, United Kingdom. Vetud also runs a separate peptide shop.",
            )}{" "}
            <Box component="a" href={`mailto:${SITE.email}`} sx={{ color: "brand.teal725" }}>
              {SITE.email}
            </Box>
          </Box>
        </Box>
      </Box>

      <Box
        component="section"
        aria-labelledby="delivery-title"
        sx={{ py: "clamp(40px, 4.7vw, 68px)", bgcolor: "brand.slate50" }}
      >
        <Box sx={container}>
          <Box component="h2" id="delivery-title" sx={h2}>
            {ct("How you get the book")}
          </Box>
          <Box
            component="ol"
            sx={{
              m: "30px 0 0",
              p: 0,
              listStyle: "none",
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: "clamp(20px, 3vw, 46px)",
              [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)", gap: "22px", mt: "24px" },
            }}
          >
            {steps.map((step, index) => (
              <Box component="li" key={step.title} sx={{ display: "flex", gap: "14px", alignItems: "flex-start" }}>
                <Box
                  component="span"
                  aria-hidden="true"
                  sx={{
                    display: "grid",
                    placeItems: "center",
                    flex: "none",
                    width: 32,
                    height: 32,
                    border: "1px solid",
                    borderColor: "brand.slate225",
                    borderRadius: "50%",
                    color: "brand.teal725",
                    fontSize: 14,
                    fontWeight: 700,
                  }}
                >
                  {index + 1}
                </Box>
                <div>
                  <Box component="h3" sx={{ m: 0, fontSize: 18, fontWeight: 650, lineHeight: "32px" }}>
                    {step.title}
                  </Box>
                  <Box
                    component="p"
                    sx={{ ...body, mt: "6px", fontSize: 15, maxWidth: "40ch", [PHONE]: { mt: "2px" } }}
                  >
                    {step.text}
                  </Box>
                </div>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  )
}
