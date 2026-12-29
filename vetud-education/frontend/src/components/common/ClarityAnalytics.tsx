"use client"

import { useEffect } from "react"
import { visitSource } from "@/lib/campaign"
import { startClarity } from "@/lib/clarity"

/**
 * Starts Microsoft Clarity once the page is idle, on the live site only (see lib/analytics.ts).
 * Where the visit came from is read straight away, before the visitor can move on from the page
 * their link opened.
 */
export default function ClarityAnalytics({ language }: { language: string }) {
  useEffect(() => {
    const source = visitSource()
    const run = () => startClarity(language, source)
    if ("requestIdleCallback" in window) {
      const id = window.requestIdleCallback(run, { timeout: 4000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(run, 1500)
    return () => clearTimeout(id)
  }, [language])
  return null
}
