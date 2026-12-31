import type { Metadata } from "next"
import GuidePage from "@/components/common/GuidePage"
import { COA_GUIDE } from "@/content/guides"
import { localizeMetadata } from "@/i18n/metadata"
import { storefrontAlternates } from "@/lib/storefront-seo"

export async function generateMetadata(): Promise<Metadata> {
  return localizeMetadata({
    alternates: await storefrontAlternates(COA_GUIDE.path),
    title: { absolute: COA_GUIDE.metaTitle },
    description: COA_GUIDE.metaDescription,
  })
}

export default function CoaGuidePage() {
  return <GuidePage guide={COA_GUIDE} />
}
