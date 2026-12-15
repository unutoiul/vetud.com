"use client"

import { createContext, useCallback, useContext, useState, type ReactNode } from "react"

/** Who chose the format last: the purchase panel (a format button) or the gallery (a photo). */
export type SelectionSource = "panel" | "gallery"

type ProductSelection = {
  format?: string
  /** Goes up with every choice, even of the format already chosen, so the other side can follow it. */
  version: number
  source?: SelectionSource
  setFormat: (format: string | undefined, source: SelectionSource) => void
}

const ProductSelectionContext = createContext<ProductSelection | null>(null)

/**
 * Shares the chosen format between the purchase panel and the gallery, both ways: choosing a format
 * shows its photo, and choosing a photo of a format selects that format (owner, 2026-12-16).
 */
export function ProductSelectionProvider({ initialFormat, children }: { initialFormat?: string; children: ReactNode }) {
  const [selection, setSelection] = useState<{ format?: string; version: number; source?: SelectionSource }>({
    format: initialFormat,
    version: 0,
  })
  const setFormat = useCallback(
    (format: string | undefined, source: SelectionSource) =>
      setSelection((current) => ({ format, version: current.version + 1, source })),
    [],
  )
  return (
    <ProductSelectionContext.Provider value={{ ...selection, setFormat }}>{children}</ProductSelectionContext.Provider>
  )
}

/** Outside a provider (e.g. in previews) the selection is simply not shared. */
export function useProductSelection(): ProductSelection {
  return useContext(ProductSelectionContext) ?? { format: undefined, version: 0, setFormat: () => {} }
}
