import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import { getTranslations } from "next-intl/server"
import Icon from "@/components/brand/Icon"
import ManufacturerNote, { MANUFACTURER_NOTE_IN_HERO } from "@/components/brand/ManufacturerNote"
import { ButtonLink } from "@/components/common/links"
import CollectionCarousel from "@/components/home/CollectionCarousel"
import CustomerReviews from "@/components/home/CustomerReviews"
import FactoryVideo from "@/components/home/FactoryVideo"
import HeroDelivery, { HeroDeliveryStrip } from "@/components/home/HeroDelivery"
import HomeCatalog from "@/components/home/HomeCatalog"
import HomeTools from "@/components/home/HomeTools"
import ManufacturerSection from "@/components/home/ManufacturerSection"
import TrustBar from "@/components/home/TrustBar"
import Section from "@/components/common/Section"
import { getCollectionResearch } from "@/content/collection-research"
import { getPageLocalization } from "@/i18n/metadata"
import { getContentTranslator } from "@/i18n/server-content"
import { getCurrentRegion } from "@/lib/medusa/current-region"
import { categoryFacets } from "@/lib/catalog-filters"
import { deliveryPromise } from "@/lib/delivery"
import { getMoney } from "@/lib/money-server"
import { listCatalogProducts, listCategories } from "@/lib/medusa/products"
import { sortProducts } from "@/lib/product"
import { localizedWebsiteStructuredData } from "@/lib/storefront-seo"
import { gutter } from "@/theme/tokens"

/** The country's name in the page's language, e.g. "Germany" or "Deutschland". */
function countryName(countryCode: string, locale: string) {
  try {
    return (
      new Intl.DisplayNames([locale], { type: "region" }).of(countryCode.toUpperCase()) ?? countryCode.toUpperCase()
    )
  } catch {
    return countryCode.toUpperCase()
  }
}

/**
 * The home page: the collection over the factory film with delivery to the visitor's country, shipping
 * facts, the kit builder and the calculator, the whole catalog by category, the manufacturer, then
 * customer reviews.
 */
export default async function ShopHome() {
  const ct = await getContentTranslator()
  const act = await getTranslations("Actions")
  const { region, countryCode } = await getCurrentRegion()
  const { locale } = await getPageLocalization()
  const [products, categories, money] = await Promise.all([
    listCatalogProducts(region.id),
    listCategories(),
    getMoney(),
  ])
  // The same live amount as the trust bar, set in Admin > Free shipping.
  const threshold =
    typeof region.metadata?.free_shipping_threshold === "number" ? region.metadata.free_shipping_threshold : 0
  const deliveryProps = {
    promise: deliveryPromise(countryCode),
    countryName: countryName(countryCode, locale),
    freeShipping:
      threshold > 0
        ? ct.template(
            "Free shipping over {v0}",
            { v0: money(threshold, region.currency_code, { whole: true }) },
            { translateValues: false },
          )
        : undefined,
  }
  // Keyed: the carousel renders it beside its own children, and React asks for a key there.
  const delivery = <HeroDelivery key="delivery" {...deliveryProps} />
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
          position: "relative",
          overflow: "clip",
          bgcolor: "brand.mintWash",
          px: gutter,
          pt: { xs: 4, md: 6 },
          pb: { xs: 4, md: 5 },
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <FactoryVideo />
        <Box sx={{ position: "relative", zIndex: 1, maxWidth: 1600, mx: "auto" }}>
          {/* Where the header has no room for it next to the logo (layout/Header). */}
          <Box sx={{ display: "none", [MANUFACTURER_NOTE_IN_HERO]: { display: "block", mb: { xs: 1, md: 3 } } }}>
            <ManufacturerNote variant="pill" />
          </Box>
          {/* On phones the full delivery card sits under the product text, so its dates also show up here. */}
          <Box sx={{ display: { xs: "block", md: "none" }, mb: 1 }}>
            <HeroDeliveryStrip {...deliveryProps} />
          </Box>
          {products.length ? (
            <CollectionCarousel
              products={sortProducts(products, "relevance")}
              researchById={Object.fromEntries(products.map((product) => [product.id, getCollectionResearch(product)]))}
              delivery={delivery}
            />
          ) : (
            <>
              <Typography sx={{ py: 6, color: "text.secondary" }}>
                {ct("Our catalog is being updated. Contact us for availability.")}
              </Typography>
              {delivery}
            </>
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

      {products.length ? <HomeTools products={products} /> : null}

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

      <ManufacturerSection />

      <CustomerReviews productTitles={Object.fromEntries(products.map((product) => [product.handle, product.title]))} />
    </>
  )
}
