import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import StarRating from "@/components/common/StarRating"
import { STORE_PROOF } from "@/content/customer-reviews"
import { getContentTranslator } from "@/i18n/server-content"

/** "★★★★★ 5 stars from over 20,000 orders shipped to customers", from customer-reviews.json. */
export default async function StoreProof({ size = "small" }: { size?: "small" | "large" }) {
  const ct = await getContentTranslator()
  const { rating, ordersShipped } = STORE_PROOF
  if (!rating || !ordersShipped) return null
  const orders = new Intl.NumberFormat(ct.locale).format(ordersShipped)
  const large = size === "large"
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        columnGap: 1.25,
        rowGap: 0.5,
      }}
    >
      <StarRating rating={rating} size={large ? 22 : 18} />
      <Typography sx={{ fontSize: large ? 16 : 14, lineHeight: 1.5, color: "text.primary" }}>
        <Box component="strong" sx={{ fontWeight: 700 }}>
          {ct.template("{v0} stars", { v0: rating }, { translateValues: false })}
        </Box>{" "}
        {ct.template("from over {v0} orders shipped to customers", { v0: orders }, { translateValues: false })}
      </Typography>
    </Box>
  )
}
