import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import StarRating from "@/components/common/StarRating"
import { STORE_PROOF } from "@/content/customer-reviews"
import { getContentTranslator } from "@/i18n/server-content"

const SIZES = {
  /** The slim bar on top of the header (layout/ProofBar). */
  bar: { star: 14, text: { xs: 12.5, sm: 13.5 } },
  small: { star: 18, text: 14 },
  large: { star: 22, text: 16 },
} as const

/** A soft middle dot between the parts of the line, with real spaces so screen readers keep the words apart. */
function Dot() {
  return (
    <>
      {" "}
      <Box component="span" sx={{ color: "text.secondary" }}>
        ·
      </Box>{" "}
    </>
  )
}

/**
 * "★★★★★ Rated 5 stars by our customers · Trusted with over 20,000 shipped orders · HPLC + MS verified"
 * (owner asked for trust wording, 2026-12-21). Rating and order count come from customer-reviews.json;
 * "HPLC + MS verified" is the shop's standing testing claim (TrustBar, /standards).
 */
export default async function StoreProof({ size = "small" }: { size?: keyof typeof SIZES }) {
  const ct = await getContentTranslator()
  const { rating, ordersShipped } = STORE_PROOF
  if (!rating || !ordersShipped) return null
  const orders = new Intl.NumberFormat(ct.locale).format(ordersShipped)
  const { star, text } = SIZES[size]
  const bar = size === "bar"
  const rated = ct.template("Rated {v0} stars", { v0: rating }, { translateValues: false })
  const customers = ct("by our customers")
  const trusted = ct.template("Trusted with over {v0} shipped orders", { v0: orders }, { translateValues: false })
  const tested = ct("HPLC + MS verified")
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: bar ? "center" : undefined,
        flexWrap: "wrap",
        columnGap: bar ? 1 : 1.25,
        rowGap: 0.5,
        textAlign: bar ? "center" : undefined,
      }}
    >
      <StarRating rating={rating} size={star} />
      <Typography sx={{ fontSize: text, lineHeight: 1.5, color: "text.primary" }}>
        <Box component="strong" sx={{ fontWeight: 700 }}>
          {rated}
        </Box>{" "}
        {bar ? (
          <>
            {/* The bar stays one row: phones get the short line, tablets drop the testing part. */}
            <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
              {customers}
              <Dot />
              {trusted}
            </Box>
            <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
              <Dot />
              {ct.template("{v0}+ orders shipped", { v0: orders }, { translateValues: false })}
            </Box>
            <Box component="span" sx={{ display: { xs: "none", md: "inline" } }}>
              <Dot />
              {tested}
            </Box>
          </>
        ) : (
          <>
            {customers}
            <Dot />
            {trusted}
            <Dot />
            {tested}
          </>
        )}
      </Typography>
    </Box>
  )
}
