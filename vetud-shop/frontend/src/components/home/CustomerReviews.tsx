import Box from "@mui/material/Box"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import Icon from "@/components/brand/Icon"
import { AppLink } from "@/components/common/links"
import Section from "@/components/common/Section"
import StarRating from "@/components/common/StarRating"
import StoreProof from "@/components/home/StoreProof"
import { CUSTOMER_REVIEWS, type CustomerReview } from "@/content/customer-reviews"
import { getContentTranslator } from "@/i18n/server-content"

/** Reviews shown straight away; the rest open under "Show all reviews" (no sideways scrolling). */
const FIRST_REVIEWS = 6

/**
 * Customer reviews on the homepage, word for word from customer-reviews.json. Hidden until the
 * owner adds real reviews there.
 */
export default async function CustomerReviews({ productTitles }: { productTitles: Record<string, string> }) {
  const ct = await getContentTranslator()
  if (!CUSTOMER_REVIEWS.length) return null
  const dates = new Intl.DateTimeFormat(ct.locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
  let countries: Intl.DisplayNames | undefined
  try {
    countries = new Intl.DisplayNames([ct.locale], { type: "region" })
  } catch {
    countries = undefined
  }

  const card = (review: CustomerReview, index: number) => {
    const country = review.country ? countries?.of(review.country.toUpperCase()) : undefined
    const productTitle = review.product ? productTitles[review.product] : undefined
    const initials = review.name
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase()
    return (
      <Box
        component="article"
        key={`${review.date}-${review.name}-${index}`}
        sx={{
          display: "flex",
          flexDirection: "column",
          gap: 1.5,
          minWidth: 0,
          p: { xs: 2.5, md: 3 },
          bgcolor: "background.paper",
          border: "1px solid",
          borderColor: "divider",
          borderRadius: "12px",
        }}
      >
        <Stack direction="row" sx={{ alignItems: "center", justifyContent: "space-between", gap: 2 }}>
          <StarRating
            rating={review.rating}
            label={ct.template("Rated {v0} out of 5", { v0: review.rating }, { translateValues: false })}
            size={17}
          />
          <Typography
            component="time"
            dateTime={review.date}
            sx={{ fontSize: 13, color: "text.secondary", whiteSpace: "nowrap" }}
          >
            {dates.format(new Date(`${review.date.slice(0, 10)}T12:00:00Z`))}
          </Typography>
        </Stack>
        {review.title ? (
          <Typography component="h3" lang={review.lang ?? "en"} sx={{ fontSize: 16, fontWeight: 700, lineHeight: 1.4 }}>
            {review.title}
          </Typography>
        ) : null}
        <Typography
          lang={review.lang ?? "en"}
          sx={{ fontSize: 15, lineHeight: 1.7, color: "text.primary", whiteSpace: "pre-line", overflowWrap: "anywhere" }}
        >
          {review.text}
        </Typography>
        <Stack
          direction="row"
          sx={{ mt: "auto", pt: 2, gap: 1.5, alignItems: "center", borderTop: "1px solid", borderColor: "divider" }}
        >
          <Box
            aria-hidden="true"
            sx={{
              display: "grid",
              placeItems: "center",
              flexShrink: 0,
              width: 38,
              height: 38,
              borderRadius: "50%",
              bgcolor: "brand.mint",
              color: "brand.navy",
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            {initials}
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontSize: 14, fontWeight: 700, lineHeight: 1.4 }}>
              {review.name}
              {country ? (
                <Box component="span" sx={{ fontWeight: 400, color: "text.secondary" }}>
                  {" · "}
                  {country}
                </Box>
              ) : null}
            </Typography>
            {review.verifiedOrder || productTitle ? (
              <Typography
                sx={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  columnGap: 0.75,
                  fontSize: 13,
                  lineHeight: 1.5,
                  color: "text.secondary",
                }}
              >
                {review.verifiedOrder ? (
                  <Box
                    component="span"
                    sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, color: "brand.green675" }}
                  >
                    <Icon name="checkCircle" sx={{ fontSize: 15 }} />
                    {ct("Verified order")}
                  </Box>
                ) : null}
                {review.verifiedOrder && productTitle ? <span aria-hidden="true">·</span> : null}
                {productTitle ? (
                  <AppLink
                    href={`/products/${review.product}`}
                    translate="no"
                    sx={{ color: "inherit", textUnderlineOffset: "3px" }}
                  >
                    {ct(productTitle)}
                  </AppLink>
                ) : null}
              </Typography>
            ) : null}
          </Box>
        </Stack>
      </Box>
    )
  }

  const grid = {
    display: "grid",
    gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))", lg: "repeat(3, minmax(0, 1fr))" },
    gap: { xs: 2, md: 2.5 },
  } as const
  const first = CUSTOMER_REVIEWS.slice(0, FIRST_REVIEWS)
  const rest = CUSTOMER_REVIEWS.slice(FIRST_REVIEWS)

  return (
    <Section tone="wash" tight aria-labelledby="customer-reviews-title">
      <Box sx={{ mb: { xs: 3, md: 4 } }}>
        <Typography
          id="customer-reviews-title"
          variant="h3"
          component="h2"
          sx={{ fontSize: { xs: 26, md: 32 }, mb: 1.5 }}
        >
          {ct("Customer reviews")}
        </Typography>
        <StoreProof size="large" />
        <Typography sx={{ mt: 1, fontSize: 13.5, color: "text.secondary", maxWidth: 640 }}>
          {ct("Sent to us by customers after their order and shown exactly as they wrote them.")}
        </Typography>
      </Box>
      <Box sx={grid}>{first.map(card)}</Box>
      {rest.length ? (
        <Box
          component="details"
          sx={{
            mt: { xs: 2, md: 2.5 },
            "&[open] > summary": { display: "none" },
          }}
        >
          <Box
            component="summary"
            sx={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              width: "fit-content",
              minHeight: 44,
              mx: "auto",
              px: 2.5,
              border: "1px solid",
              borderColor: "brand.lineStrong",
              borderRadius: "8px",
              bgcolor: "background.paper",
              fontSize: 14,
              fontWeight: 600,
              cursor: "pointer",
              listStyle: "none",
              "&::-webkit-details-marker": { display: "none" },
              "&:focus-visible": { outline: "2px solid", outlineColor: "brand.blue", outlineOffset: 2 },
            }}
          >
            {ct.template("Show all {v0} reviews", { v0: CUSTOMER_REVIEWS.length }, { translateValues: false })}
          </Box>
          <Box sx={grid}>{rest.map((review, index) => card(review, index + FIRST_REVIEWS))}</Box>
        </Box>
      ) : null}
    </Section>
  )
}
