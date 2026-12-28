"use client"

import { useEffect } from "react"
import { startGoogleAds } from "@/lib/google-ads"

/** Starts the Google Ads tag once the page is idle (see lib/google-ads.ts). */
export default function GoogleAdsTag() {
  useEffect(() => {
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(startGoogleAds, { timeout: 4000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(startGoogleAds, 1500)
    return () => clearTimeout(id)
  }, [])
  return null
}
