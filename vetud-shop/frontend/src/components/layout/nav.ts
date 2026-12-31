import { educationHref } from "@/lib/config"

/** Message keys (Common namespace) for the shop's own pages, shared by the header and footer. */
export const NAV_LABEL_KEYS = {
  "/shop": "shop",
  "/standards": "standards",
  "/calculator": "calculator",
  "/build-your-own-kit": "kit",
  "/book": "book",
  "/tracking": "tracking",
  "/contact": "contact",
} as const

export type NavHref = keyof typeof NAV_LABEL_KEYS

type NavLink = { label: string; href: NavHref }

/** Links out to the education site (www.vetud.com). `key` is the label's message key (Common namespace). */
export const EDUCATION_LINKS = [
  { key: "learn", label: "Education", href: educationHref("/learn") },
  { key: "news", label: "News", href: educationHref("/news") },
  { key: "videos", label: "Videos", href: educationHref("/videos") },
  { key: "community", label: "Community", href: educationHref("/community") },
] as const

/**
 * The desktop header after the "Products" menu: the product menu leads, then the book (owner,
 * 2026-12-02), then the peptide calculator, which took the place of the link out to the education
 * site (owner, 2026-12-21). Education, news, videos and the community are in the footer.
 */
export const HEADER_LINKS: NavLink[] = [
  { label: "Book", href: "/book" },
  { label: "Peptide calculator", href: "/calculator" },
]

/**
 * The strip under the desktop "Products" panel (the phone menu no longer lists them: owner, 2026-12-16).
 * The peptide calculator has its own card in the panel and the phone menu instead (owner, 2026-12-21).
 */
export const SECONDARY_LINKS: NavLink[] = [
  { label: "Our standards", href: "/standards" },
  { label: "Tracking", href: "/tracking" },
  { label: "Contact", href: "/contact" },
]

export const FOOTER_LINKS = {
  explore: [
    { label: "Shop", href: "/shop" },
    { label: "Build your own kit", href: "/build-your-own-kit" },
    { label: "Our standards", href: "/standards" },
    { label: "Peptide calculator", href: "/calculator" },
    { label: "Book", href: "/book" },
    { label: "Order tracking", href: "/tracking" },
    ...EDUCATION_LINKS.map(({ label, href }) => ({ label, href })),
  ],
  information: [
    { label: "My orders & tracking", href: "/account/orders" },
    { label: "Shipping policy", href: "/legal/shipping" },
    { label: "How to read a certificate", href: "/research-documentation" },
    { label: "How our catalog works", href: "/research-catalog" },
    { label: "Contact support", href: "/contact" },
  ],
  legal: [
    { label: "Terms of sale", href: "/legal/terms" },
    { label: "Privacy policy", href: "/legal/privacy" },
    { label: "Research use policy", href: "/legal/research-use" },
    { label: "Returns policy", href: "/legal/returns" },
    { label: "Refund policy", href: "/legal/refunds" },
    { label: "Chargeback policy", href: "/legal/chargebacks" },
  ],
}
