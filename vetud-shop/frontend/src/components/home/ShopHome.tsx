import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import { getTranslations } from "next-intl/server"
import Icon from "@/components/brand/Icon"
import { ButtonLink } from "@/components/common/links"
import CollectionCarousel from "@/components/home/CollectionCarousel"
import CustomerReviews from "@/components/home/CustomerReviews"
import HomeCatalog from "@/components/home/HomeCatalog"
import ProductFacts from "@/components/home/ProductFacts"
import TrustBar from "@/components/home/TrustBar"
import Section from "@/components/common/Section"
import { getCollectionResearch } from "@/content/collection-research"
import { getPageLocalization } from "@/i18n/metadata"
import { getContentTranslator } from "@/i18n/server-content"
import { getCurrentRegion } from "@/lib/medusa/current-region"
import { categoryFacets } from "@/lib/catalog-filters"
import { listCatalogProducts, listCategories } from "@/lib/medusa/products"
import { sortProducts } from "@/lib/product"
import { localizedWebsiteStructuredData } from "@/lib/storefront-seo"
import { gutter } from "@/theme/tokens"

/** The home page: the collection, shipping facts, the whole catalog by category, product facts, then customer reviews. */
export default async function ShopHome() {
  const ct = await getContentTranslator()
  const act = await getTranslations("Actions")
  const { region, countryCode } = await getCurrentRegion()
  const { locale } = await getPageLocalization()
  const [products, categories] = await Promise.all([listCatalogProducts(region.id), listCategories()])
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(localizedWebsiteStructuredData(locale)).replace(/</g, "\\u003c"),
        }}
      />
      <Box
        component="section"
        aria-label={ct("Research collection")}
        sx={{
          overflow: "clip",
          bgcolor: "brand.mintWash",
          px: gutter,
          pt: { xs: 4, md: 6 },
          pb: { xs: 4, md: 5 },
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Box sx={{ maxWidth: 1600, mx: "auto" }}>
          {products.length ? (
            <CollectionCarousel
              products={sortProducts(products, "relevance")}
              researchById={Object.fromEntries(products.map((product) => [product.id, getCollectionResearch(product)]))}
            />
          ) : (
            <Typography sx={{ py: 6, color: "text.secondary" }}>
              {ct("Our catalog is being updated. Contact us for availability.")}
            </Typography>
          )}
          {/* The star proof line sits in the bar on top of the header now (layout/ProofBar, owner 2026-12-16). */}
          <Box sx={{ display: "flex", justifyContent: "center", mt: 3 }}>
            <ButtonLink href="/shop" variant="contained" endIcon={<Icon name="arrowUpRight" />}>
              {act("shopCatalog")}
            </ButtonLink>
          </Box>
        </Box>
      </Box>

      <TrustBar region={region} countryCode={countryCode} />

      {products.length ? (
        <Section tone="white" tight aria-labelledby="home-products-title">
          <Typography
            id="home-products-title"
            variant="h3"
            component="h2"
            sx={{ fontSize: { xs: 26, md: 32 }, mb: { xs: 2.5, md: 4 } }}
          >
            {ct("Shop all products")}
          </Typography>
          <HomeCatalog
            products={sortProducts(products, "relevance")}
            categories={categoryFacets(categories, products)}
          />
        </Section>
      ) : null}

      <ProductFacts region={region} countryCode={countryCode} />

      <CustomerReviews
        productTitles={Object.fromEntries(products.map((product) => [product.handle, product.title]))}
      />
    </>
  )
}
