import Box from "@mui/material/Box"
import { alpha, type SxProps, type Theme } from "@mui/material/styles"
import Image from "next/image"
import { brand } from "@/theme/tokens"
import { AppLink } from "../common/links"
import { BOOK } from "./book"

export default function BookCover({
  alt,
  sizes,
  priority,
  href,
  sx,
}: {
  alt: string
  sizes: string
  priority?: boolean
  href?: string
  sx?: SxProps<Theme>
}) {
  const cover = (
    <Image
      src={BOOK.cutout.src}
      width={BOOK.cutout.width}
      height={BOOK.cutout.height}
      alt={alt}
      sizes={sizes}
      preload={priority}
      style={{ display: "block", width: "100%", height: "auto" }}
    />
  )
  const frame: SxProps<Theme> = [
    {
      display: "block",
      width: "100%",
      mx: "auto",
      // The book has no box around it: the shadow follows its own outline.
      filter: `drop-shadow(0 18px 24px ${alpha(brand.navyDeep, 0.6)}) drop-shadow(0 4px 8px ${alpha(brand.navyDeep, 0.4)})`,
    },
    ...(Array.isArray(sx) ? sx : [sx ?? {}]),
  ]
  return href ? (
    <AppLink href={href} sx={frame}>
      {cover}
    </AppLink>
  ) : (
    <Box component="span" sx={frame}>
      {cover}
    </Box>
  )
}
