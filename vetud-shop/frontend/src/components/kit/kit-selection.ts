"use client"

import { useCallback, useMemo, useSyncExternalStore } from "react"

/** Quantity by variant id, in the order the shopper picked them. */
export type KitSelection = Record<string, number>

const STORAGE_KEY = "vetud_kit"
const listeners = new Set<() => void>()
/** Used when storage is unavailable (private mode): the kit then lasts for this page view. */
let memory = ""

function read() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) ?? memory
  } catch {
    return memory
  }
}

function write(selection: KitSelection) {
  memory = Object.keys(selection).length ? JSON.stringify(selection) : ""
  try {
    if (memory) window.localStorage.setItem(STORAGE_KEY, memory)
    else window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Kept in memory only.
  }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener("storage", listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", listener)
  }
}

function parse(saved: string, max: (variantId: string) => number): KitSelection {
  try {
    const entries = Object.entries(JSON.parse(saved || "{}") as Record<string, unknown>)
    return Object.fromEntries(
      entries.flatMap(([variantId, quantity]) => {
        const count = Math.min(Math.floor(Number(quantity)), max(variantId))
        return count > 0 ? [[variantId, count]] : []
      }),
    )
  } catch {
    return {}
  }
}

/**
 * The kit being built. It survives a reload, a visit to a product page and other tabs. `max` says
 * how many of a variant can be bought; 0 drops sizes that are no longer sold.
 */
export function useKitSelection(max: (variantId: string) => number) {
  const saved = useSyncExternalStore(subscribe, read, () => "")
  const selection = useMemo(() => parse(saved, max), [saved, max])
  const setQuantity = useCallback(
    (variantId: string, quantity: number) => {
      const next = parse(read(), max)
      const count = Math.min(quantity, max(variantId))
      if (count > 0) next[variantId] = count
      else delete next[variantId]
      write(next)
    },
    [max],
  )
  const clear = useCallback(() => write({}), [])
  return { selection, setQuantity, clear }
}
