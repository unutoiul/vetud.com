import Clarity from "@microsoft/clarity"
import { CLARITY_HOSTS, CLARITY_ID, cookielessAnalytics } from "./analytics"
import type { VisitSource } from "./campaign"

type ClarityQueue = ((...args: unknown[]) => void) & { q?: unknown[] }

declare global {
  interface Window {
    clarity?: ClarityQueue
  }
}

let queued = false
let loaded = false

/**
 * Clarity's command queue (the same one its own snippet sets up), with the consent signal first.
 * Calls made before Clarity's script has loaded wait in window.clarity.q. On localhost and previews
 * the script never loads, so they stay there, where they can be checked, and nothing is sent.
 */
function queue() {
  if (!window.clarity) {
    const clarity: ClarityQueue = function () {
      // Clarity reads each queued call as an Arguments object.
      // eslint-disable-next-line prefer-rest-params
      ;(clarity.q = clarity.q ?? []).push(arguments)
    }
    window.clarity = clarity
  }
  if (!queued) {
    queued = true
    Clarity.consentV2({ ad_Storage: "denied", analytics_Storage: cookielessAnalytics() ? "denied" : "granted" })
  }
}

/** Starts Clarity (live site only) and labels the visit with its language and where it came from. */
export function startClarity(language: string, source: VisitSource | null) {
  queue()
  if (!loaded && CLARITY_ID && CLARITY_HOSTS.includes(window.location.hostname)) {
    loaded = true
    Clarity.init(CLARITY_ID)
  }
  Clarity.setTag("language", language)
  for (const [key, value] of Object.entries(source ?? {})) Clarity.setTag(key, value)
}

/**
 * Marks this visit in Clarity with an event to filter on (Filters › Custom events), such as
 * "book_purchase", and asks Clarity to keep its recording.
 */
export function clarityEvent(name: string) {
  queue()
  Clarity.event(name)
  Clarity.upgrade(name)
}
