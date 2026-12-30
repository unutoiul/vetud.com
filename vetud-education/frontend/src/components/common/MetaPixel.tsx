"use client"

import { usePathname, useSearchParams } from "next/navigation"
import { useEffect } from "react"
import { trackMetaPageView } from "@/lib/meta-pixel"

/**
 * Sends Meta a page view for each page once it is idle (see lib/meta-pixel.ts). It also looks again when
 * the address's parameters change, because the book page removes its private code after loading.
 * Reads the address, so it sits inside Suspense.
 */
export default function MetaPixel() {
  const pathname = usePathname()
  const query = useSearchParams().toString()
  useEffect(() => {
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(trackMetaPageView, { timeout: 4000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(trackMetaPageView, 1500)
    return () => clearTimeout(id)
  }, [pathname, query])
  return null
}
