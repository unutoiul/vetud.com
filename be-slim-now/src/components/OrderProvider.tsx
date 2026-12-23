"use client"

import dynamic from "next/dynamic"
import { createContext, useCallback, useContext, useMemo, useState } from "react"
import type { ProductId, Strength } from "@/config/site"

const OrderModal = dynamic(() => import("./OrderModal"), { ssr: false })

type Selection = { product: ProductId; strength: Strength }
type OrderContextValue = {
  openOrder: (selection?: Partial<Selection>) => void
}

const OrderContext = createContext<OrderContextValue>({
  openOrder: () => {},
})

/**
 * Lets any "Buy now" button open the one order form with a pen chosen. (The "extra 10%" subscriber
 * pop-up that also lived here was removed on 2026-12-23; discount codes are typed in the form.)
 */
export function OrderProvider({ children }: { children: React.ReactNode }) {
  const [orderOpen, setOrderOpen] = useState(false)
  const [orderLoaded, setOrderLoaded] = useState(false)
  const [selection, setSelection] = useState<Selection>({ product: "retatrutide", strength: "40mg" })

  const openOrder = useCallback((next?: Partial<Selection>) => {
    if (next) setSelection((current) => ({ ...current, ...next }))
    setOrderLoaded(true)
    setOrderOpen(true)
  }, [])

  const value = useMemo(() => ({ openOrder }), [openOrder])

  return (
    <OrderContext.Provider value={value}>
      {children}
      {orderLoaded && <OrderModal open={orderOpen} initial={selection} onClose={() => setOrderOpen(false)} />}
    </OrderContext.Provider>
  )
}

export const useOrder = () => useContext(OrderContext)
