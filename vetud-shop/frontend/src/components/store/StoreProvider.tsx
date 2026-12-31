"use client"

import type { HttpTypes } from "@medusajs/types"
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { sdk } from "@/lib/medusa/sdk"
import type { KitTier } from "@/lib/kit"
import type { CountryOption } from "@/lib/medusa/regions"

export const CART_FIELDS = [
  "*items",
  "*items.adjustments",
  "*items.product",
  "+items.product.metadata",
  "*items.product.categories",
  "*items.variant",
  "*shipping_methods",
  "*shipping_address",
  "+metadata",
  "*payment_collection",
  "*payment_collection.payment_sessions",
  "*region",
  "*region.countries",
  "*promotions",
].join(",")

const CART_STORAGE_KEY = "vetud_cart_id"

function readCartId() {
  try {
    return window.localStorage.getItem(CART_STORAGE_KEY)
  } catch {
    return null
  }
}

function writeCartId(id: string | null) {
  try {
    if (id) {
      window.localStorage.setItem(CART_STORAGE_KEY, id)
    } else {
      window.localStorage.removeItem(CART_STORAGE_KEY)
    }
  } catch {
    // Storage can be unavailable (private mode); the cart then lasts for this page view.
  }
}

export type RegionSummary = {
  id: string
  name: string
  currencyCode: string
  /** Cart total from which standard shipping is free (region metadata, set by the backend). */
  freeShippingThreshold?: number
}

type StoreContextValue = {
  countryCode: string
  region: RegionSummary
  countries: CountryOption[]
  /** Every country checkout delivers to (ISO codes): the whole world, wider than `countries`. */
  deliveryCountries: string[]
  /** The kit discount steps running now, smallest first; empty while there are none. */
  kitTiers: KitTier[]
  cart: HttpTypes.StoreCart | null
  cartReady: boolean
  pending: boolean
  error: string | null
  itemCount: number
  drawerOpen: boolean
  openDrawer: () => void
  closeDrawer: () => void
  addItem: (variantId: string, quantity: number) => Promise<boolean>
  /** Several products at once (a kit), in one request where possible. */
  addItems: (items: { variantId: string; quantity: number }[]) => Promise<boolean>
  updateItem: (lineId: string, quantity: number) => Promise<void>
  removeItem: (lineId: string) => Promise<void>
  refreshCart: () => Promise<HttpTypes.StoreCart | null>
  linkCustomerCart: () => Promise<HttpTypes.StoreCart>
  /** A new guest cart with the same items and codes, for a checkout that a signed-out shopper can't use. */
  restartCart: () => Promise<HttpTypes.StoreCart>
  isCurrentCart: (id: string) => boolean
  setCart: (cart: HttpTypes.StoreCart | null) => void
  clearCart: () => void
  clearError: () => void
}

const StoreContext = createContext<StoreContextValue | null>(null)

function errorMessage(error: unknown) {
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message: unknown }).message)
  }
  return "Something went wrong. Please try again."
}

type NewLine = { variant_id: string; quantity: number }

/** One request for the whole list; one per product on a backend without the kit route. */
async function addLines(cartId: string, lines: NewLine[]) {
  try {
    const { cart } = await sdk.client.fetch<HttpTypes.StoreCartResponse>(`/store/carts/${cartId}/kit`, {
      method: "POST",
      body: { items: lines },
      query: { fields: CART_FIELDS },
    })
    return cart
  } catch (error) {
    if ((error as { status?: number }).status !== 404) throw error
  }
  let cart: HttpTypes.StoreCart | undefined
  for (const line of lines) ({ cart } = await sdk.store.cart.createLineItem(cartId, line, { fields: CART_FIELDS }))
  if (!cart) throw new Error("Something went wrong. Please try again.")
  return cart
}

type StoreProviderProps = {
  countryCode: string
  region: RegionSummary
  countries: CountryOption[]
  deliveryCountries: string[]
  kitTiers: KitTier[]
  children: ReactNode
}

export default function StoreProvider({
  countryCode,
  region,
  countries,
  deliveryCountries,
  kitTiers,
  children,
}: StoreProviderProps) {
  const [cart, setCartState] = useState<HttpTypes.StoreCart | null>(null)
  const [cartReady, setCartReady] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const cartRef = useRef<HttpTypes.StoreCart | null>(null)
  const cartVersion = useRef(0)

  const setCart = useCallback((next: HttpTypes.StoreCart | null) => {
    if (!next) cartVersion.current += 1
    cartRef.current = next
    setCartState(next)
    writeCartId(next?.id ?? null)
  }, [])

  const clearCart = useCallback(() => {
    setCart(null)
    setDrawerOpen(false)
  }, [setCart])

  const retrieve = useCallback(async (id: string) => {
    const { cart: fetched } = await sdk.store.cart.retrieve(id, { fields: CART_FIELDS })
    return fetched
  }, [])

  // Load the saved cart, dropping it if it was completed, and move it to the current region.
  useEffect(() => {
    let cancelled = false
    const version = cartVersion.current
    async function load() {
      const id = readCartId()
      if (!id) {
        setCartReady(true)
        return
      }
      try {
        let saved = await retrieve(id)
        if (saved.completed_at) {
          if (!cancelled && version === cartVersion.current) setCart(null)
          return
        }
        if (saved.region_id !== region.id) {
          const { cart: moved } = await sdk.store.cart.update(
            saved.id,
            { region_id: region.id },
            { fields: CART_FIELDS },
          )
          saved = moved
        }
        if (!cancelled && version === cartVersion.current) setCart(saved)
      } catch {
        if (!cancelled && version === cartVersion.current) setCart(null)
      } finally {
        if (!cancelled) setCartReady(true)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [region.id, retrieve, setCart])

  const run = useCallback(async <T,>(task: () => Promise<T>): Promise<T | undefined> => {
    setPending(true)
    setError(null)
    try {
      return await task()
    } catch (err) {
      setError(errorMessage(err))
      return undefined
    } finally {
      setPending(false)
    }
  }, [])

  const ensureCart = useCallback(async () => {
    if (cartRef.current) {
      return cartRef.current
    }
    const version = cartVersion.current
    const { cart: created } = await sdk.store.cart.create({ region_id: region.id }, { fields: CART_FIELDS })
    if (version !== cartVersion.current) throw new Error("Your session changed. Please try again.")
    setCart(created)
    return created
  }, [region.id, setCart])

  const addItem = useCallback(
    async (variantId: string, quantity: number) => {
      const result = await run(async () => {
        const current = await ensureCart()
        const { cart: updated } = await sdk.store.cart.createLineItem(
          current.id,
          { variant_id: variantId, quantity },
          { fields: CART_FIELDS },
        )
        if (cartRef.current?.id !== current.id) return false
        setCart(updated)
        setDrawerOpen(true)
        return true
      })
      return result === true
    },
    [ensureCart, run, setCart],
  )

  const addItems = useCallback(
    async (items: { variantId: string; quantity: number }[]) => {
      if (!items.length) return false
      const lines = items.map(({ variantId, quantity }) => ({ variant_id: variantId, quantity }))
      const result = await run(async () => {
        const current = cartRef.current
        const version = cartVersion.current
        const updated = current
          ? await addLines(current.id, lines)
          : (await sdk.store.cart.create({ region_id: region.id, items: lines }, { fields: CART_FIELDS })).cart
        if (current ? cartRef.current?.id !== current.id : version !== cartVersion.current) return false
        setCart(updated)
        setDrawerOpen(true)
        return true
      })
      return result === true
    },
    [region.id, run, setCart],
  )

  const updateItem = useCallback(
    async (lineId: string, quantity: number) => {
      await run(async () => {
        const current = cartRef.current
        if (!current) return
        const { cart: updated } = await sdk.store.cart.updateLineItem(
          current.id,
          lineId,
          { quantity },
          { fields: CART_FIELDS },
        )
        if (cartRef.current?.id === current.id) setCart(updated)
      })
    },
    [run, setCart],
  )

  const removeItem = useCallback(
    async (lineId: string) => {
      await run(async () => {
        const current = cartRef.current
        if (!current) return
        await sdk.store.cart.deleteLineItem(current.id, lineId)
        const fresh = await retrieve(current.id)
        if (cartRef.current?.id === current.id) setCart(fresh)
      })
    },
    [retrieve, run, setCart],
  )

  const refreshCart = useCallback(async () => {
    const current = cartRef.current
    if (!current) return null
    const fresh = await retrieve(current.id)
    if (cartRef.current?.id !== current.id) return null
    setCart(fresh)
    return fresh
  }, [retrieve, setCart])

  const linkCustomerCart = useCallback(async () => {
    const current = cartRef.current
    if (!current) throw new Error("Your cart is no longer available. Please refresh checkout.")
    // Identity comes from the SDK's customer token, never from the typed email.
    // Medusa also recalculates customer-specific prices when transferring a guest cart.
    const { cart: linked } = await sdk.store.cart.transferCart(current.id, { fields: CART_FIELDS })
    if (cartRef.current?.id !== current.id) throw new Error("Your session changed. Please return to checkout.")
    setCart(linked)
    return linked
  }, [setCart])

  // A cart that belongs to a member account can't be checked out signed out (validateCartOwner on
  // the backend). The shopper keeps their basket in a new guest cart and the member's cart is left as it is.
  const restartCart = useCallback(async () => {
    const current = cartRef.current
    if (!current) throw new Error("Your cart is no longer available. Please refresh checkout.")
    const items = (current.items ?? []).flatMap((item) =>
      item.variant_id ? [{ variant_id: item.variant_id, quantity: Number(item.quantity) }] : [],
    )
    const codes = (current.promotions ?? []).flatMap((promotion) =>
      promotion.code && !(promotion as { is_automatic?: boolean }).is_automatic ? [promotion.code] : [],
    )
    const create = (promo_codes: string[]) =>
      sdk.store.cart.create(
        { region_id: current.region_id ?? region.id, items, ...(promo_codes.length ? { promo_codes } : {}) },
        { fields: CART_FIELDS },
      )
    // A code that no longer applies doesn't stop the new cart.
    const { cart: created } = await create(codes).catch((error) => (codes.length ? create([]) : Promise.reject(error)))
    if (cartRef.current?.id !== current.id) throw new Error("Your session changed. Please return to checkout.")
    setCart(created)
    return created
  }, [region.id, setCart])

  const isCurrentCart = useCallback((id: string) => cartRef.current?.id === id, [])

  const value = useMemo<StoreContextValue>(
    () => ({
      countryCode,
      region,
      countries,
      deliveryCountries,
      kitTiers,
      cart,
      cartReady,
      pending,
      error,
      itemCount: (cart?.items ?? []).reduce((sum, item) => sum + Number(item.quantity), 0),
      drawerOpen,
      openDrawer: () => setDrawerOpen(true),
      closeDrawer: () => setDrawerOpen(false),
      addItem,
      addItems,
      updateItem,
      removeItem,
      refreshCart,
      linkCustomerCart,
      restartCart,
      isCurrentCart,
      setCart,
      clearCart,
      clearError: () => setError(null),
    }),
    [
      countryCode,
      region,
      countries,
      deliveryCountries,
      kitTiers,
      cart,
      cartReady,
      pending,
      error,
      drawerOpen,
      addItem,
      addItems,
      updateItem,
      removeItem,
      refreshCart,
      linkCustomerCart,
      restartCart,
      isCurrentCart,
      setCart,
      clearCart,
    ],
  )

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

/** Country segment of the current URL, or undefined outside the store layout. */
export function useCountryCode() {
  return useContext(StoreContext)?.countryCode
}

export function useStore() {
  const context = useContext(StoreContext)
  if (!context) {
    throw new Error("useStore must be used inside <StoreProvider>")
  }
  return context
}
