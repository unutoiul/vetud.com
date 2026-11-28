/**
 * When the book pop-up opens: one minute after arriving, then again one minute after each close,
 * until this browser asks for the book (owner request 2026-11-29). Kept for the tab (sessionStorage),
 * so moving between pages or reloading doesn't restart the minute. It holds no personal information.
 */
const DUE_KEY = "vetud_shop_book_popup_due"
export const BOOK_POPUP_EVERY_MS = 60 * 1000

/** When the pop-up is next due; the first visit in this tab starts the minute. */
export function bookPopupDueAt(now = Date.now()) {
  try {
    const due = Number(window.sessionStorage.getItem(DUE_KEY))
    // Ignore a missing value, or one further away than a minute (left by an older version).
    if (due > 0 && due <= now + BOOK_POPUP_EVERY_MS) return due
  } catch {
    // Without storage the minute starts again on each page load.
  }
  return postponeBookPopup(now)
}

/** Closed: offer it again in a minute. Saved at once, so the next page or a reload sees it. */
export function postponeBookPopup(now = Date.now()) {
  const due = now + BOOK_POPUP_EVERY_MS
  try {
    window.sessionStorage.setItem(DUE_KEY, String(due))
  } catch {
    // The caller still waits a minute in React when storage is blocked.
  }
  return due
}
