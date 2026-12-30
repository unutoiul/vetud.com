import type { ReactNode } from "react"
import Box from "@mui/material/Box"
import { BOOK_CHAPTERS, BOOK_PEPTIDE_COUNT, BOOK_TOPICS } from "@/content/book"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { brand } from "@/theme/tokens"
import Icon from "../brand/Icon"
import { AppLink } from "../common/links"
import { BOOK } from "./book"
import BookScene from "./BookScene"

const PHONE = "@media (max-width:759px)"
const STACKED_CONTENTS = "@media (max-width:899px)"
const SERIF = 'Georgia, "Times New Roman", serif'

const container = { width: "min(calc(100% - 2 * clamp(20px, 5vw, 72px)), 1184px)", mx: "auto" } as const
const heading = { m: 0, fontFamily: SERIF, fontWeight: 400, lineHeight: 1.08, letterSpacing: "-.046em" } as const
const h2 = { ...heading, fontSize: "clamp(34px, 3.45vw, 50px)" } as const
const h3 = { ...heading, fontSize: "clamp(26px, 2.4vw, 34px)" } as const
const body = { m: 0, color: "brand.slate625", lineHeight: 1.65 } as const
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
        sx={{
          // Offset the site's 120px scroll padding so the section starts at the sticky header.
          scrollMarginTop: { xs: "-44px", md: "-28px" },
          py: "clamp(32px, 4.5vw, 68px)",
          borderTop: "1px solid",
          borderColor: "brand.slate125",
          overflowWrap: "anywhere",
        }}
      >
        <Box sx={container}>
          <Box
            component="header"
            sx={{
              display: "grid",
              gridTemplateColumns: "minmax(0, .85fr) minmax(0, 1.65fr)",
              gap: "clamp(32px, 6vw, 90px)",
              mb: "clamp(28px, 3vw, 44px)",
              [STACKED_CONTENTS]: { gridTemplateColumns: "minmax(0, 1fr)", gap: 0, mb: "16px" },
            }}
          >
            <Box component="h2" id="contents-title" sx={h2}>
              {ct("Inside the book")}
            </Box>
            <Box
              component="p"
              sx={{
                ...body,
                fontSize: "clamp(1rem, 1.2vw, 1.125rem)",
                textWrap: "balance",
                [STACKED_CONTENTS]: { mt: "10px", textWrap: "pretty" },
              }}
            >
              {ct(
                "26 guides, one for each compound, and a separate section on nasal sprays. Some of the compounds are prescription medicines. Others are experimental and not approved for people. Each guide says which, and separates what published studies did from what people do in practice.",
              )}
            </Box>
            <Box
              component="a"
              href="#book-topics"
              sx={{ ...textLink, display: "none", justifySelf: "start", [STACKED_CONTENTS]: { display: "inline-flex" } }}
            >
              {ct("Jump to the seven topics")}
              <Icon name="chevronDown" />
            </Box>
          </Box>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 1.1fr) minmax(0, 1fr)",
              gap: "clamp(36px, 5vw, 76px)",
              [STACKED_CONTENTS]: { gridTemplateColumns: "minmax(0, 1fr)", gap: "32px" },
            }}
          >
            <Box sx={{ pt: "clamp(24px, 2.5vw, 36px)", [STACKED_CONTENTS]: { pt: 0 } }}>
              <Box component="h3" sx={h3}>
                {ct("What every guide covers")}
              </Box>
              <Box component="ol" sx={{ m: "20px 0 0", p: 0, listStyle: "none", [PHONE]: { mt: "14px" } }}>
                {BOOK_CHAPTERS.map((chapter, index) => (
                  <Box
                    component="li"
                    key={chapter.title}
                    sx={{
                      display: "grid",
                      gridTemplateColumns: "1.5rem minmax(0, 1fr)",
                      gap: "clamp(14px, 1.5vw, 22px)",
                      py: "clamp(14px, 1.2vw, 18px)",
                      borderTop: "1px solid",
                      borderColor: "brand.slate125",
                      "&:last-child": { pb: 0 },
                    }}
                  >
                    <Box
                      component="span"
                      aria-hidden="true"
                      sx={{
                        fontFamily: SERIF,
                        fontSize: "1.5rem",
                        lineHeight: 1,
                        color: "brand.teal725",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {index + 1}.
                    </Box>
                    <div>
                      <Box component="h4" sx={{ m: 0, fontSize: "1.0625rem", fontWeight: 700, lineHeight: 1.4 }}>
                        {ct(chapter.title)}
                      </Box>
                      <Box
                        component="p"
                        sx={{ ...body, mt: "4px", fontSize: "0.9375rem", lineHeight: 1.55, textWrap: "pretty" }}
                      >
                        {ct(chapter.text)}
                      </Box>
                    </div>
                  </Box>
                ))}
              </Box>
            </Box>

            <Box
              component="section"
              id="book-topics"
              aria-labelledby="book-topics-title"
              tabIndex={-1}
              sx={{
                display: "flex",
                flexDirection: "column",
                bgcolor: "brand.teal850",
                color: "brand.onNavy",
                borderRadius: "18px",
                p: "clamp(24px, 2.5vw, 36px)",
                [PHONE]: { p: "24px 20px 12px", borderRadius: "14px" },
              }}
            >
              <Box component="h3" id="book-topics-title" sx={h3}>
                {ct("The seven topics")}
              </Box>
              <Box
                component="p"
                sx={{ m: "8px 0 20px", color: "brand.onNavyMuted", lineHeight: 1.5, fontSize: "0.9375rem" }}
              >
                {ct("How the 26 guides are grouped in the book.")}
              </Box>
              <Box
                component="ul"
                sx={{
                  m: 0,
                  p: 0,
                  listStyle: "none",
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                {BOOK_TOPICS.map((topic) => (
                  <Box
                    component="li"
                    key={topic.id}
                    sx={{
                      flex: "1 0 auto",
                      display: "flex",
                      alignItems: "center",
                      gap: "14px",
                      py: "15px",
                      borderTop: "1px solid",
                      borderColor: "brand.whiteA16",
                      [PHONE]: { gap: "10px", py: "13px" },
                    }}
                  >
                    <Icon name={topic.icon} sx={{ fontSize: 23, color: "brand.teal225" }} />
                    <Box
                      component="span"
                      sx={{ flex: 1, fontSize: "clamp(1rem, 1.25vw, 1.125rem)", lineHeight: 1.4, fontWeight: 600 }}
                    >
                      {ct(topic.title)}
                    </Box>
                    <Box
                      component="span"
                      sx={{
                        fontSize: "0.875rem",
                        fontVariantNumeric: "tabular-nums",
                        color: "brand.onNavyMuted",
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
          </Box>
        </Box>

        <Box
          component="aside"
          aria-labelledby="book-notice-title"
          sx={{
            ...container,
            display: "grid",
            gridTemplateAreas: `"mark title copy" "mark link copy"`,
            gridTemplateColumns: "auto minmax(224px, 1fr) minmax(0, 2.15fr)",
            columnGap: "clamp(16px, 1.8vw, 24px)",
            mt: "clamp(32px, 4vw, 56px)",
            px: "clamp(20px, 3vw, 40px)",
            border: "1px solid",
            borderColor: "brand.slate125",
            borderRadius: "14px",
            bgcolor: "brand.mintWash",
            [PHONE]: {
              gridTemplateAreas: `"mark title" "copy copy" "link link"`,
              gridTemplateColumns: "auto minmax(0, 1fr)",
              columnGap: "14px",
              pb: "10px",
            },
          }}
        >
          <Box
            component="svg"
            aria-hidden="true"
            viewBox="0 0 48 72"
            sx={{ gridArea: "mark", width: 48, color: "brand.teal725", [PHONE]: { width: 36 } }}
          >
            <path fill="currentColor" d="M0 0h48v72L24 60 0 72Z" />
            <path
              d="M24 26q-5-4-13-3v18q8-1 13 3 5-4 13-3V23q-8-1-13 3v18"
              fill="none"
              stroke={brand.white}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </Box>
          <Box
            component="h3"
            id="book-notice-title"
            sx={{
              ...h3,
              gridArea: "title",
              alignSelf: "end",
              mt: "clamp(24px, 2.5vw, 36px)",
              [PHONE]: { mt: "18px", alignSelf: "start" },
            }}
          >
            {ct("Before you buy")}
          </Box>
          <Box
            component="p"
            sx={{
              ...body,
              gridArea: "copy",
              display: "flex",
              alignItems: "center",
              my: "clamp(24px, 2.5vw, 36px)",
              pl: "clamp(24px, 3.5vw, 52px)",
              borderLeft: "1px solid",
              borderColor: "brand.lineStrong",
              fontSize: "clamp(1rem, 1.25vw, 1.125rem)",
              textWrap: "balance",
              [PHONE]: { m: "14px 0 4px", pl: 0, borderLeft: 0, textWrap: "pretty" },
            }}
          >
            {ct(
              "This book is general education for adults. It is not medical advice and not a recommendation to use any compound. Talk to a doctor before making any decision about your health or a medicine.",
            )}
          </Box>
          <AppLink
            href="/legal/disclaimer"
            sx={{
              ...textLink,
              gridArea: "link",
              placeSelf: "start",
              lineHeight: 1.4,
              mb: "clamp(14px, 1.8vw, 26px)",
              [PHONE]: { mb: 0 },
            }}
          >
            {ct("Read the medical disclaimer")}
            <Icon name="arrowRight" />
          </AppLink>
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
