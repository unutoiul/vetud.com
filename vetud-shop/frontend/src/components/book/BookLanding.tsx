import type { ReactNode } from "react"
import Box from "@mui/material/Box"
import MuiLink from "@mui/material/Link"
import { BOOK_CHAPTERS, BOOK_PEPTIDE_COUNT, BOOK_TOPICS, NASAL_SPRAY_STEPS } from "@/content/book"
import { educationHref } from "@/lib/config"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { brand } from "@/theme/tokens"
import Icon from "../brand/Icon"
import BookStatusBadge from "./BookStatusBadge"
import { BOOK } from "./book"
import BookScene from "./BookScene"

/** Layout breakpoints of this page (phones, then very narrow phones). */
const PHONE = "@media (max-width:759px)"
const NARROW = "@media (max-width:390px)"
const SERIF = 'Georgia, "Times New Roman", serif'

const container = { width: "min(calc(100% - 2 * clamp(20px, 5vw, 72px)), 1184px)", mx: "auto" } as const
const heading = { m: 0, fontFamily: SERIF, fontWeight: 400, lineHeight: 1.08, letterSpacing: "-.046em" } as const
const h2 = { ...heading, fontSize: "clamp(34px, 3.45vw, 50px)" } as const
const h3 = { ...heading, fontSize: "clamp(26px, 2.4vw, 34px)" } as const
const body = { m: 0, color: "brand.slate625", lineHeight: 1.65 } as const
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
              "A plain-language guide to 26 peptides, from semaglutide to GHK-Cu: what each one does, how to mix it, its side effects and what the research really shows.",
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
              {ct.template("Get the PDF for {v0}", { v0: BOOK.price }, { translateValues: false })}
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
            sx={{ ...body, mt: "16px", maxWidth: "62ch", fontSize: "clamp(16px, 1.2vw, 18px)", [PHONE]: { mt: "10px" } }}
          >
            {ct(
              "26 guides, one for each compound, and a step-by-step how-to for making a nasal spray. Every guide follows the same chapters, so the mixing steps, the side effects and the safety notes are always in the same place.",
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

          {/* The book's separate nasal-spray how-to, the part readers ask about most. */}
          <Box
            component="section"
            aria-labelledby="nasal-spray-title"
            sx={{
              mt: "clamp(28px, 3vw, 40px)",
              display: "grid",
              gridTemplateColumns: "minmax(0, .8fr) minmax(0, 1.2fr)",
              gap: "clamp(20px, 4vw, 56px)",
              p: "clamp(24px, 3.4vw, 44px)",
              borderRadius: "18px",
              bgcolor: "brand.teal850",
              color: "brand.white",
              [PHONE]: { gridTemplateColumns: "minmax(0, 1fr)", gap: "18px" },
            }}
          >
            <div>
              <Box
                component="p"
                sx={{
                  m: 0,
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  color: "brand.cyan",
                  fontSize: 14,
                  fontWeight: 650,
                  "& svg": { fontSize: 18 },
                }}
              >
                <Icon name="flask" />
                {ct("Bonus how-to")}
              </Box>
              <Box component="h3" id="nasal-spray-title" sx={{ ...h3, mt: "10px", color: "brand.white" }}>
                {ct("Making and storing a nasal spray")}
              </Box>
              <Box component="p" sx={{ ...body, mt: "12px", color: "brand.onNavyMuted", fontSize: 15 }}>
                {ct(
                  "A separate step-by-step guide to turning a peptide vial into a nasal spray that gives the same amount with every press.",
                )}
              </Box>
            </div>
            <Box
              component="ul"
              sx={{
                m: 0,
                p: 0,
                listStyle: "none",
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: "14px 24px",
                alignContent: "center",
                "@media (max-width:1023px)": { gridTemplateColumns: "minmax(0, 1fr)" },
              }}
            >
              {NASAL_SPRAY_STEPS.map((step) => (
                <Box
                  component="li"
                  key={step}
                  sx={{
                    display: "flex",
                    gap: "10px",
                    alignItems: "flex-start",
                    color: "brand.white",
                    fontSize: 15,
                    lineHeight: 1.5,
                    "& svg": { flex: "none", mt: "2px", fontSize: 18, color: "brand.cyan" },
                  }}
                >
                  <Icon name="check" />
                  {ct(step)}
                </Box>
              ))}
            </Box>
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
              {ct.template("The {v0} guides", { v0: BOOK_PEPTIDE_COUNT }, { translateValues: false })}
            </Box>
            <Box
              component="p"
              sx={{ ...body, mt: "12px", maxWidth: "34ch", [PHONE]: { mt: "8px", maxWidth: "50ch" } }}
            >
              {ct(
                "Grouped as in the book. Open a topic to see each compound, its research status and a free guide to it on vetud.com.",
              )}
            </Box>
          </div>
          <Box sx={{ borderTop: "1px solid", borderColor: "brand.slate125" }}>
            {BOOK_TOPICS.map((topic) => (
              <Box
                component="details"
                key={topic.id}
                sx={{
                  borderBottom: "1px solid",
                  borderColor: "brand.slate125",
                  "&[open] > summary .book-chevron": { transform: "rotate(180deg)" },
                }}
              >
                <Box
                  component="summary"
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: "16px",
                    p: "16px 4px",
                    lineHeight: 1.4,
                    listStyle: "none",
                    cursor: "pointer",
                    "&::-webkit-details-marker": { display: "none" },
                    "&:hover": { color: "brand.teal725" },
                    [PHONE]: { gap: "10px" },
                    [NARROW]: { display: "grid", gridTemplateColumns: "34px minmax(0, 1fr) 18px", gap: "4px 10px" },
                  }}
                >
                  <Box
                    component="span"
                    sx={{
                      ...iconTile,
                      "& svg": { fontSize: 22 },
                      [PHONE]: { width: 35, height: 38, borderRadius: "9px" },
                      [NARROW]: { gridRow: "1 / 3" },
                    }}
                  >
                    <Icon name={topic.icon} />
                  </Box>
                  <Box component="span" sx={{ minWidth: 0, display: "grid", flex: 1, gap: "4px" }}>
                    <Box
                      component="strong"
                      sx={{ fontSize: "clamp(16px, 1.4vw, 20px)", fontWeight: 650, [PHONE]: { fontSize: 16 } }}
                    >
                      {ct(topic.title)}
                    </Box>
                    <Box component="span" sx={{ color: "brand.slate625", fontSize: 13 }}>
                      {topic.peptides
                        .slice(0, 3)
                        .map((peptide) => peptide.name)
                        .join(", ")}
                      {topic.peptides.length > 3 ? "…" : ""}
                    </Box>
                  </Box>
                  <Box
                    component="span"
                    sx={{
                      fontSize: 13,
                      fontVariantNumeric: "tabular-nums",
                      color: "brand.slate625",
                      whiteSpace: "nowrap",
                      [PHONE]: { fontSize: 12 },
                      [NARROW]: { gridColumn: 2 },
                    }}
                  >
                    {topic.peptides.length === 1
                      ? ct("1 guide")
                      : ct.template("{v0} guides", { v0: topic.peptides.length }, { translateValues: false })}
                  </Box>
                  <Icon
                    name="chevronDown"
                    className="book-chevron"
                    sx={{
                      flex: "none",
                      color: "brand.teal725",
                      fontSize: 19,
                      [NARROW]: { gridColumn: 3, gridRow: "1 / 3" },
                    }}
                  />
                </Box>
                <Box
                  component="ul"
                  sx={{
                    m: "0 0 18px",
                    p: "0 18px",
                    listStyle: "none",
                    bgcolor: "brand.mintWash",
                    borderRadius: "10px",
                    "& > li": { p: "10px 0 15px" },
                    "& > li + li": { borderTop: "1px solid", borderColor: "brand.slate125" },
                  }}
                >
                  {topic.peptides.map((peptide) => {
                    return (
                      <li key={peptide.name}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            flexWrap: "wrap",
                            gap: "0 16px",
                            justifyContent: "space-between",
                          }}
                        >
                          {/* Each name opens its free guide on vetud.com, the VETUD learning site. */}
                          <MuiLink
                            href={educationHref(`/learn/${peptide.slug}`)}
                            target="_blank"
                            rel="noopener"
                            sx={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "6px",
                              minHeight: 44,
                              fontSize: 16,
                              color: "brand.teal725",
                              "& svg": { fontSize: 16 },
                            }}
                          >
                            {peptide.name}
                            <Icon name="arrowUpRight" />
                          </MuiLink>
                          {peptide.status && <BookStatusBadge status={peptide.status} size="small" />}
                        </Box>
                        <Box component="p" sx={{ ...body, fontSize: 14 }}>
                          {ct(peptide.description)}
                        </Box>
                      </li>
                    )
                  })}
                </Box>
              </Box>
            ))}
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
