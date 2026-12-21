import Box from "@mui/material/Box"
import StoreProof from "@/components/home/StoreProof"
import { STORE_PROOF } from "@/content/customer-reviews"
import { gutter } from "@/theme/tokens"

/**
 * The store's proof line ("★★★★★ Rated 5 stars by our customers · Trusted with over 20,000 shipped orders"), centred in a slim bar on top
 * of the header on every page (owner, 2026-12-16). It scrolls away with the page; the header stays pinned.
 */
export default function ProofBar() {
  if (!STORE_PROOF.rating || !STORE_PROOF.ordersShipped) return null
  return (
    <Box
      sx={{
        px: gutter,
        py: 0.75,
        minHeight: 34,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        bgcolor: "brand.mintWash",
        borderBottom: "1px solid",
        borderColor: "divider",
      }}
    >
      <StoreProof size="bar" />
    </Box>
  )
}
