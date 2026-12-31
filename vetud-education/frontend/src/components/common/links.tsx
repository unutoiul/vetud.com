"use client"

import Button, { type ButtonProps } from "@mui/material/Button"
import MuiLink, { type LinkProps as MuiLinkProps } from "@mui/material/Link"
import NextLink from "next/link"
import { forwardRef, useSyncExternalStore } from "react"
import { useLanguage } from "./language"

/** Prefixes internal paths with the visitor's language, e.g. "/learn" -> "/en/learn". */
export function useLocalizedHref() {
  const language = useLanguage()
  return (href: string) => {
    if (!href.startsWith("/")) return href
    return href === "/" ? `/${language}` : `/${language}${href}`
  }
}

const BOOK_PAGE = /^\/[^/]+\/book\/?$/
const noSubscription = () => () => {}

/**
 * On the book page, where ads lead, links load their page only when clicked. Loading the guides and news in the
 * background would bring their medicine names onto a page that must not carry them (Google Ads, 2026-12-31).
 * Reads the address after hydration, not from a URL hook, so links need no <Suspense>.
 */
function useLoadsOnClickOnly() {
  return useSyncExternalStore(noSubscription, () => BOOK_PAGE.test(window.location.pathname), () => true)
}

type LocalizedNextLinkProps = React.ComponentProps<typeof NextLink> & { href: string }

/** next/link with the language prefix applied. Use it as `component` for MUI components. */
export const LocalizedNextLink = forwardRef<HTMLAnchorElement, LocalizedNextLinkProps>(function LocalizedNextLink(
  { href, ...props },
  ref,
) {
  const localize = useLocalizedHref()
  const onClickOnly = useLoadsOnClickOnly()
  return <NextLink ref={ref} href={localize(href)} prefetch={onClickOnly ? false : undefined} {...props} />
})

export function ButtonLink({ href, ...props }: ButtonProps & { href: string }) {
  return <Button component={LocalizedNextLink} href={href} {...props} />
}

export function AppLink({ href, ...props }: MuiLinkProps & { href: string }) {
  return <MuiLink component={LocalizedNextLink} href={href} {...props} />
}
