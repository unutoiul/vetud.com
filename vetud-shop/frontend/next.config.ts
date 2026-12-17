import type { NextConfig } from "next"
import createNextIntlPlugin from "next-intl/plugin"

// Cache Components uses a static shell, so it cannot use a per-request script nonce.
// Limit checkout resources while allowing Next's inline bootstrap and MUI styles.
const backendOrigin = new URL(process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000").origin
// BlueSnap's secure card fields and wallet buttons (sandpay/pay.bluesnap.com), Google Pay, the
// Cardinal Commerce 3-D Secure scripts and the Kount fraud check (kaptcha.com) BlueSnap uses.
// Apple Pay runs in Safari itself.
const blueSnapSources =
  "https://*.bluesnap.com https://pay.google.com https://*.cardinalcommerce.com https://*.payroc.com https://*.kaptcha.com"
const checkoutCsp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://maps.googleapis.com https://maps.gstatic.com https://*.nmi.com ${blueSnapSources}`,
  `connect-src 'self' ${backendOrigin} https://*.googleapis.com https://*.gstatic.com https://*.nmi.com ${blueSnapSources}${process.env.NODE_ENV === "development" ? " ws://localhost:* ws://127.0.0.1:*" : ""}`,
  // A card's 3-D Secure check opens the shopper's own bank's page, which can be on any https host.
  `frame-src 'self' https://*.nmi.com ${blueSnapSources} https:`,
  `img-src 'self' data: blob: https: ${backendOrigin}`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https:",
  "frame-ancestors 'self'",
].join("; ")

// Learning pages, news, videos and the community live on the education site since 2026-11-11.
// Temporary redirects until the move has settled.
const educationUrl = (process.env.NEXT_PUBLIC_EDUCATION_URL || "https://www.vetud.com").replace(/\/$/, "")
const educationRedirects = [
  {
    source: "/:country(fr|lu)/:section(learn|news|videos|community)/:path*",
    destination: `${educationUrl}/fr/:section/:path*`,
    permanent: false,
  },
  {
    source: "/:country([a-z]{2})/:section(learn|news|videos|community)/:path*",
    destination: `${educationUrl}/en/:section/:path*`,
    permanent: false,
  },
  {
    source: "/:section(learn|news|community)/:path*",
    destination: `${educationUrl}/en/:section/:path*`,
    permanent: false,
  },
  // /videos/<file> is this site's own product video, so only the page itself moves.
  { source: "/videos", destination: `${educationUrl}/en/videos`, permanent: false },
  // The old single Learn page, before it grew into the learning hub.
  { source: "/:country([a-z]{2})/education", destination: `${educationUrl}/en/learn`, permanent: false },
  { source: "/education", destination: `${educationUrl}/en/learn`, permanent: false },
]

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // No stylesheet at all: MUI's styles are in the HTML and the fonts are declared through MUI
  // (src/theme/fonts.ts), so nothing blocks the first paint (experimental.inlineCss no longer needed).
  turbopack: {
    // Drops Next's built-in polyfills for features every supported browser has (see the loader).
    rules: {
      "polyfill-module.js": {
        condition: { path: /next[\\/]dist[\\/](esm[\\/])?build[\\/]polyfills[\\/]polyfill-module\.js$/ },
        loaders: ["./scripts/no-legacy-polyfills.cjs"],
        as: "*.js",
      },
    },
  },
  // Vercel needs nothing extra. For a VPS or Docker host, build with NEXT_OUTPUT=standalone.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  poweredByHeader: false,
  async headers() {
    return [
      // Font files carry their version in the name (src/theme/fonts.ts), so browsers may keep them a year.
      { source: "/fonts/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/:countryCode/checkout", headers: [{ key: "Content-Security-Policy", value: checkoutCsp }] },
    ]
  },
  // The Medusa Admin lives on the backend under /app, at admin.vetudpeptides.com in production
  // (MEDUSA_ADMIN_URL, owner 2026-11-25). This makes vetudpeptides.com/admin a shortcut to it.
  async redirects() {
    const adminUrl = (
      process.env.MEDUSA_ADMIN_URL ||
      `${(process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/$/, "")}/app`
    ).replace(/\/$/, "")
    return [
      ...educationRedirects,
      { source: "/:countryCode/legal/shipping-returns", destination: "/:countryCode/legal/shipping", permanent: true },
      { source: "/legal/shipping-returns", destination: "/legal/shipping", permanent: true },
      { source: "/:countryCode/discover", destination: "/:countryCode/shop", permanent: true },
      { source: "/discover", destination: "/shop", permanent: true },
      // The lot lookup page was removed (owner, 2026-12-18); sent emails and search engines still link to it.
      { source: "/:countryCode/documentation", destination: "/:countryCode/standards", permanent: true },
      { source: "/documentation", destination: "/standards", permanent: true },
      // The unspecified Melanotan kit was replaced by Melanotan I and II (2026-11-04).
      {
        source: "/:countryCode/products/melanotan",
        destination: "/:countryCode/shop?category=beauty",
        permanent: false,
      },
      { source: "/admin", destination: adminUrl, permanent: false },
      { source: "/admin/:path*", destination: adminUrl, permanent: false },
    ]
  },
  images: {
    // Locally, product photos come from the Medusa dev server on localhost, which Next blocks by
    // default (SSRF protection). Allowed in development only; production keeps the protection.
    dangerouslyAllowLocalIP: process.env.NODE_ENV === "development",
    // Product photos uploaded to Medusa (served by the Medusa server under /static).
    remotePatterns: [
      { protocol: "http", hostname: "localhost", port: "9000" },
      { protocol: "https", hostname: "**" },
    ],
  },
}

export default createNextIntlPlugin()(nextConfig)
