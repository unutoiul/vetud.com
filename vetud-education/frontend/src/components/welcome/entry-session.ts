/**
 * The age confirmation is saved in a cookie for a year (owner, 2026-11-28), so a visitor confirms
 * their age once per browser, not on every visit. Only "yes, 21 or older" is stored: no name, no
 * birth date. The age went from 18 to 21 on 2026-12-16, so the cookie got a new name: an 18+ answer
 * from before (cookie vetud_adult, or the older tab-only sessionStorage keys) no longer counts.
 */
const ADULT_COOKIE = "vetud_adult_21"
const ADULT_COOKIE_MAX_AGE = 60 * 60 * 24 * 365
const OLD_COOKIE = "vetud_adult"
const OLD_SESSION_KEYS = ["vetud_education_entry_v2", "vetud_education_entry_v1"]

export type EntryVisitor = { adult: true }

const ADULT: EntryVisitor = { adult: true }

/** Whether this browser has already confirmed the visitor is 21 or older. */
export function entryVisitor(): EntryVisitor | null {
  try {
    return document.cookie.split(";").some((part) => part.trim() === `${ADULT_COOKIE}=1`) ? ADULT : null
  } catch {
    return null
  }
}

export function rememberEntryVisitor(adult: boolean): EntryVisitor | null {
  if (!adult) return null
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : ""
    document.cookie = `${ADULT_COOKIE}=1; Max-Age=${ADULT_COOKIE_MAX_AGE}; Path=/; SameSite=Lax${secure}`
    // Tidy away the old 18+ answer.
    document.cookie = `${OLD_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax${secure}`
    for (const key of OLD_SESSION_KEYS) window.sessionStorage.removeItem(key)
  } catch {
    // React keeps the confirmation for this visit when cookies or storage are blocked.
  }
  return ADULT
}
