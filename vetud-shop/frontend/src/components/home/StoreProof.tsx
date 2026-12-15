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

/** "★★★★★ 5 stars from over 20,000 orders shipped to customers", from customer-reviews.json. */
export default async function StoreProof({ size = "small" }: { size?: keyof typeof SIZES }) {
  const ct = await getContentTranslator()
  const { rating, ordersShipped } = STORE_PROOF
  if (!rating || !ordersShipped) return null
  const orders = new Intl.NumberFormat(ct.locale).format(ordersShipped)
  const { star, text } = SIZES[size]
  const full = ct.template("from over {v0} orders shipped to customers", { v0: orders }, { translateValues: false })
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: size === "bar" ? "center" : undefined,
        flexWrap: "wrap",
        columnGap: size === "bar" ? 1 : 1.25,
        rowGap: 0.5,
        textAlign: size === "bar" ? "center" : undefined,
      }}
    >
      <StarRating rating={rating} size={star} />
      <Typography sx={{ fontSize: text, lineHeight: 1.5, color: "text.primary" }}>
        <Box component="strong" sx={{ fontWeight: 700 }}>
          {ct.template("{v0} stars", { v0: rating }, { translateValues: false })}
        </Box>{" "}
        {size === "bar" ? (
          <>
            {/* Phones get the shorter line so the bar stays one row. */}
            <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
              {full}
            </Box>
            <Box component="span" sx={{ display: { xs: "inline", sm: "none" } }}>
              {ct.template("from over {v0} orders shipped", { v0: orders }, { translateValues: false })}
            </Box>
          </>
        ) : (
          full
        )}
      </Typography>
    </Box>
  )
}
