"use client"

import dynamic from "next/dynamic"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { subscribedInBrowser } from "../newsletter/subscription"
import { bookHandledInBrowser } from "../book/book"
import type { WelcomeOffer } from "./WelcomeSplash"
import EntrySplash from "./EntrySplash"
import { entryVisitor, rememberEntryVisitor, type EntryVisitor } from "./entry-session"
import {
  closeWelcomeForVisit,
  dismissWelcomeForSession,
  startWelcomeForSession,
  welcomeClosedForVisit,
} from "./session"

// Loaded only where it can open: it brings the whole article list, which is heavy and full of medicine names,
// and the book page that ads lead to must not carry those.
const WelcomeSplash = dynamic(() => import("./WelcomeSplash"), { ssr: false })

// Pages opened from an email link or a payment, where a full-screen sign-up would get in the way.
const QUIET_PATHS = /^\/[^/]+\/(newsletter|book)(\/|$)/

/**
 * What the pop-up offers. The newsletter is hidden for now (owner, 2026-11-27): the window offers the
 * $4.99 PDF book instead: email first, then payment on the page that email links to. Set back to "newsletter" to bring the newsletter back.
 */
const OFFER: WelcomeOffer = "book"
const alreadyDone = () => (OFFER === "book" ? bookHandledInBrowser() : subscribedInBrowser())

/**
 * Offer the email list once per visit, thirty seconds after entry (owner, 2026-11-27: it used to
 * return every 30 seconds until subscribed).
 * Check browser preferences before opening so navigation and reloads cannot flash the splash.
 */
export default function WelcomeExperience() {
  const pathname = usePathname()
  // null until read after hydration: the server can't know what this browser stored.
  const [subscribed, setSubscribed] = useState<boolean | null>(null)
  const [cooldownUntil, setCooldownUntil] = useState(0)
  const [thanking, setThanking] = useState(false)
  const [closed, setClosed] = useState(false)
  const [visitor, setVisitor] = useState<EntryVisitor | null | undefined>(undefined)

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setCooldownUntil((value) => Math.max(value, startWelcomeForSession()))
      setSubscribed(alreadyDone())
      setClosed(welcomeClosedForVisit())
      setVisitor(entryVisitor())
    })
    return () => window.cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    const refresh = () => {
      // Check again before reopening, including signups completed in another tab.
      setSubscribed((value) => (value === null ? null : value || alreadyDone()))
      setCooldownUntil((value) => (value > Date.now() ? value : 0))
    }
    const timer = cooldownUntil ? window.setTimeout(refresh, Math.max(0, cooldownUntil - Date.now())) : undefined
    window.addEventListener("focus", refresh)
    window.addEventListener("storage", refresh)
    document.addEventListener("visibilitychange", refresh)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("focus", refresh)
      window.removeEventListener("storage", refresh)
      document.removeEventListener("visibilitychange", refresh)
    }
  }, [cooldownUntil])

  const quiet = QUIET_PATHS.test(pathname)
  const asking = subscribed === false && !quiet
  // After signing up, the thank-you stays until it is closed, and the splash doesn't return.
  const open = !!visitor && cooldownUntil === 0 && (thanking || (asking && !closed))

  return (
    <>
      <EntrySplash
        open={visitor === null}
        onEnter={() => {
          const accepted = rememberEntryVisitor(true)
          if (!accepted) return
          // Let the visitor enter the actual site before offering the existing newsletter splash.
          setCooldownUntil(dismissWelcomeForSession())
          setVisitor(accepted)
        }}
      />
      {(!quiet || thanking) && (
        <WelcomeSplash
          open={open}
          offer={OFFER}
          onDismiss={() => {
            closeWelcomeForVisit()
            setClosed(true)
            setThanking(false)
          }}
          onSubscribed={() => {
            dismissWelcomeForSession()
            setSubscribed(true)
            setThanking(true)
          }}
        />
      )}
    </>
  )
}
