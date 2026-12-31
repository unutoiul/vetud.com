import type { Metadata } from "next"
import GuidePage from "@/components/common/GuidePage"
import { CATALOG_GUIDE } from "@/content/guides"
import { localizeMetadata } from "@/i18n/metadata"
import { storefrontAlternates } from "@/lib/storefront-seo"

export async function generateMetadata(): Promise<Metadata> {
  return localizeMetadata({
    alternates: await storefrontAlternates(CATALOG_GUIDE.path),
    title: { absolute: CATALOG_GUIDE.metaTitle },
    description: CATALOG_GUIDE.metaDescription,
  })
}

export default function CatalogGuidePage() {
  return <GuidePage guide={CATALOG_GUIDE} />
}
