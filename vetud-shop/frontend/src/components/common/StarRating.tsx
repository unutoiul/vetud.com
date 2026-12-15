import Box from "@mui/material/Box"
import { brand } from "@/theme/tokens"

const STAR = "M12 2.2l2.95 6.2 6.8.82-5 4.7 1.3 6.73L12 17.4l-6.05 3.25 1.3-6.73-5-4.7 6.8-.82L12 2.2Z"

/**
 * Five stars filled up to `rating`, read out as `label` ("Rated 5 out of 5"). Without a label the
 * stars are decoration, for when the text next to them already says the rating.
 */
export default function StarRating({ rating, label, size = 18 }: { rating: number; label?: string; size?: number }) {
  const filled = Math.round(rating)
  return (
    <Box
      component="span"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      sx={{ display: "inline-flex", gap: "2px", lineHeight: 0, flexShrink: 0, verticalAlign: "middle" }}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Box
          key={star}
          component="svg"
          viewBox="0 0 24 24"
          aria-hidden="true"
          focusable="false"
          sx={{ width: size, height: size, fill: star <= filled ? brand.star : brand.lineStrong }}
        >
          <path d={STAR} />
        </Box>
      ))}
    </Box>
  )
}
