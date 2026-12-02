"use client"

import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { bookHandledInBrowser } from "./book"
import BookPopup from "./BookPopup"
import { bookPopupDueAt, postponeBookPopup } from "./popup-timer"

// Pages where a pop-up would get in the way of a purchase, a payment return or an email link.
const QUIET_PATHS = /^\/[^/]+\/(cart|checkout|order|newsletter|book)(\/|$)/

/**
 * The book pop-up (owner request 2026-11-29): it opens a minute after arriving and again a minute
 * after each close, until the visitor enters their email (or buys the book) in this browser.
 * After the email it stays open while the visitor is taken to vetud.com's book page, and never returns.
 */
export default function BookExperience() {
  const pathname = usePathname()
  // null until read after hydration: the server can't know what this browser stored.
  const [handled, setHandled] = useState<boolean | null>(null)
  const [dueAt, setDueAt] = useState<number | null>(null)
  const [due, setDue] = useState(false)
  const [thanking, setThanking] = useState(false)

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setHandled(bookHandledInBrowser())
      setDueAt(bookPopupDueAt())
    })
    return () => window.cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    if (dueAt === null) return
    const check = () => {
      // Check again before opening, including a request made in another tab.
      setHandled((value) => (value === null ? null : value || bookHandledInBrowser()))
      setDue(Date.now() >= dueAt)
    }
    const timer = window.setTimeout(check, Math.max(0, dueAt - Date.now()))
    window.addEventListener("focus", check)
    window.addEventListener("storage", check)
    document.addEventListener("visibilitychange", check)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("focus", check)
      window.removeEventListener("storage", check)
      document.removeEventListener("visibilitychange", check)
    }
  }, [dueAt])

  const open = thanking || (due && handled === false && !QUIET_PATHS.test(pathname))

  return (
    <BookPopup
      open={open}
      onDismiss={() => {
        setThanking(false)
        setDue(false)
        setDueAt(postponeBookPopup())
      }}
      onRequested={() => {
        setHandled(true)
        setThanking(true)
      }}
    />
  )
}
