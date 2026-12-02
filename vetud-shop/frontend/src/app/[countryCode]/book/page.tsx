import Box from "@mui/material/Box"
import Skeleton from "@mui/material/Skeleton"
import type { Metadata } from "next"
import { Suspense } from "react"
import BookBuyBox from "@/components/book/BookBuyBox"
import BookLanding from "@/components/book/BookLanding"
import { BOOK } from "@/components/book/book"
import { localizeMetadata } from "@/i18n/metadata"

export async function generateMetadata(): Promise<Metadata> {
  return localizeMetadata({
    title: BOOK.title,
    description: "32 peptides explained in detail, in plain language. A PDF book for $4.99.",
    robots: { index: false, follow: false },
    openGraph: {
      title: BOOK.title,
      images: [{ url: BOOK.cover, width: BOOK.width, height: BOOK.height, alt: BOOK.title }],
    },
    twitter: { card: "summary_large_image", title: BOOK.title, images: [{ url: BOOK.cover, alt: BOOK.title }] },
  })
}

/**
 * The book's page in the shop, the same as vetud.com's /book (owner request 2026-11-29). The book is
 * paid for on vetud.com only (owner, 2026-12-02), so the buy button opens vetud.com's book page, with
 * an older email link's token (?t=…) passed along. Only the buy box reads the address, so it alone
 * waits behind Suspense.
 */
export default function BookPage() {
  return (
    <BookLanding
      buyBox={
        <Suspense fallback={<Skeleton variant="rounded" height={188} sx={{ mt: 2.5, borderRadius: "8px" }} />}>
          <Box data-clarity-mask="True">
            <BookBuyBox />
          </Box>
        </Suspense>
      }
    />
  )
}
