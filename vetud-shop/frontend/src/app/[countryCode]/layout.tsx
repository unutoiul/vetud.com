import { localizeMetadata } from "@/i18n/metadata"
import { getTranslations } from "next-intl/server"
import Box from "@mui/material/Box"
import type { Metadata, Viewport } from "next"
import { countryCode } from "next/root-params"
import { Suspense } from "react"
import CartDrawer from "@/components/cart/CartDrawer"
import ClarityAnalytics from "@/components/common/ClarityAnalytics"
import WhatsAppButton from "@/components/common/WhatsAppButton"
import SplashPreload from "@/components/welcome/SplashPreload"
import WelcomeExperience from "@/components/welcome/WelcomeExperience"
import AccountProvider from "@/components/account/AccountProvider"
import Footer from "@/components/layout/Footer"
import Header from "@/components/layout/Header"
import ProofBar from "@/components/layout/ProofBar"
import SaleBannerSlot from "@/components/layout/SaleBannerSlot"
import StoreProvider from "@/components/store/StoreProvider"
import { BASE_URL, PRERENDERED_COUNTRIES, SITE } from "@/lib/config"
import { categoryFacets } from "@/lib/catalog-filters"
import { listDeliveryCountries } from "@/lib/medusa/delivery"
import { getKitTiers } from "@/lib/medusa/kit-offer"
import { listCatalogProducts, listCategories } from "@/lib/medusa/products"
import { getStoreRegion, listCountryCodes, listCountryOptions } from "@/lib/medusa/regions"
import { sortProducts } from "@/lib/product"
import { buildProductMenu, EMPTY_PRODUCT_MENU } from "@/lib/product-menu"
import { parseStoreSegment } from "@/lib/store-segment"
import { preloadFonts } from "@/theme/fonts"
import ThemeRegistry from "@/theme/ThemeRegistry"
import { NextIntlClientProvider } from "next-intl"
import { getClientI18n } from "@/i18n/server-config"
import { pageLocale } from "@/i18n/page-language"
import { brand } from "@/theme/tokens"

export async function generateMetadata(): Promise<Metadata> {
  return localizeMetadata({
    metadataBase: new URL(BASE_URL),
    title: {
      default: `${SITE.name}: a clearer perspective on peptide science`,
      template: `%s · ${SITE.name}`,
    },
    description: SITE.description,
    openGraph: { siteName: SITE.name, type: "website" },
  })
}

export const viewport: Viewport = {
  themeColor: brand.slate25,
}

// The main countries are built ahead of time; the rest render on their first visit (see PRERENDERED_COUNTRIES).
export async function generateStaticParams() {
  const codes = await listCountryCodes()
  const prerendered = codes.filter((code) => PRERENDERED_COUNTRIES.includes(code))
  return (prerendered.length ? prerendered : codes.slice(0, 1)).map((code) => ({ countryCode: code }))
}

export default async function CountryLayout({ children }: LayoutProps<"/[countryCode]">) {
  const act = await getTranslations("Actions")
  // "se" or, when the shopper picked another currency, "se-usd" (see lib/store-segment.ts).
  const { country: code, currency } = parseStoreSegment(await countryCode())
  const i18n = await getClientI18n(code)
  const region = await getStoreRegion(code, currency)
  if (!region) {
    throw new Error("No regions found. Is the Medusa backend running and seeded?")
  }
  const [countries, deliveryCountries, kitTiers, catalog] = await Promise.all([
    listCountryOptions(),
    listDeliveryCountries(),
    getKitTiers(),
    // The header's product menu and search suggestions; the site still renders without them.
    Promise.all([listCatalogProducts(region.id), listCategories()])
      .then(([products, categories]) =>
        buildProductMenu(sortProducts(products, "relevance"), categoryFacets(categories, products)),
      )
      .catch(() => EMPTY_PRODUCT_MENU),
  ])

  return (
    <html lang={pageLocale(code)}>
      <head>
        {/* The fonts are declared through MUI (theme/fonts.ts); fetch the first ones before the styles ask. */}
        {preloadFonts.map((href) => (
          <link key={href} rel="preload" href={href} as="font" type="font/woff2" crossOrigin="anonymous" />
        ))}
      </head>
      <body>
        <NextIntlClientProvider {...i18n}>
          <ThemeRegistry>
            <StoreProvider
              countryCode={code}
              region={{
                id: region.id,
                name: region.name,
                currencyCode: region.currency_code,
                freeShippingThreshold:
                  typeof region.metadata?.free_shipping_threshold === "number"
                    ? region.metadata.free_shipping_threshold
                    : undefined,
              }}
              countries={countries}
              deliveryCountries={deliveryCountries}
              kitTiers={kitTiers}
            >
              <AccountProvider>
                <Box
                  component="a"
                  href="#main"
                  sx={{
                    position: "absolute",
                    left: 8,
                    top: -48,
                    zIndex: 2000,
                    bgcolor: "brand.navy",
                    color: brand.white,
                    px: 2,
                    py: 1,
                    borderRadius: 1,
                    "&:focus": { top: 8 },
                  }}
                >
                  {act("skipContent")}
                </Box>
                <Suspense fallback={null}>
                  <SaleBannerSlot />
                </Suspense>
                <ProofBar />
                <Header catalog={catalog} />
                <Box component="main" id="main" sx={{ minHeight: "60vh" }}>
                  {children}
                </Box>
                <Footer country={code} />
                <CartDrawer />
                <WhatsAppButton />
                <SplashPreload />
                <ClarityAnalytics country={code} />
                <Suspense fallback={null}>
                  <WelcomeExperience />
                </Suspense>
              </AccountProvider>
            </StoreProvider>
          </ThemeRegistry>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
