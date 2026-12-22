import { localizeMetadata } from "@/i18n/metadata"
import { useContentTranslator } from "@/i18n/use-content-translator"
import Skeleton from "@mui/material/Skeleton"
import type { Metadata } from "next"
import { Suspense } from "react"
import ReceiptPage from "@/components/checkout/ReceiptPage"
import PageHeader from "@/components/common/PageHeader"
import Section from "@/components/common/Section"

export async function generateMetadata(): Promise<Metadata> {
  return localizeMetadata({
    title: "Pay with Wise",
    robots: { index: false },
  })
}

/** The order email's "Upload your receipt" link: pay with Wise and send the receipt, no sign-in needed. */
export default function OrderReceiptPage() {
  const ct = useContentTranslator()
  return (
    <>
      <PageHeader eyebrow={ct("Your order")} title={ct("Pay with Wise and send your receipt")} />
      <Section tone="white" tight data-clarity-mask="True">
        <Suspense fallback={<Skeleton variant="rounded" height={420} />}>
          <ReceiptPage />
        </Suspense>
      </Section>
    </>
  )
}
