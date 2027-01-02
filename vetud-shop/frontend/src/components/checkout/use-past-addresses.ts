import { useEffect, useState } from "react"
import type { AddressValues } from "@/lib/address"
import { forgetPlacedOrders, memberPastAddresses, placedHereAddresses, readPlacedOrders } from "@/lib/past-orders"

/**
 * The addresses this shopper's earlier orders went to, or null while they load. A guest gets those
 * of the orders this browser placed with the same email; a signed-in shopper gets all of theirs.
 * Checkout works the same without them, so a failed request is just an empty list.
 */
export function usePastAddresses(customerId: string | undefined, email: string | null | undefined) {
  // Rendered in the browser only: checkout waits for the saved cart first.
  const [placedHere, setPlacedHere] = useState(readPlacedOrders)
  const [loaded, setLoaded] = useState<{ key: string; list: AddressValues[] } | null>(null)
  const key = customerId ? `member:${customerId}` : email && placedHere.length ? `guest:${email.toLowerCase()}` : ""

  useEffect(() => {
    if (!key) return
    let cancelled = false
    const request = customerId ? memberPastAddresses() : placedHereAddresses(email ?? "", placedHere)
    request
      .catch((): AddressValues[] => [])
      .then((list) => {
        if (!cancelled) setLoaded({ key, list })
      })
    return () => {
      cancelled = true
    }
  }, [key, customerId, email, placedHere])

  return {
    pastAddresses: key ? (loaded?.key === key ? loaded.list : null) : NONE,
    /** Stops filling in addresses in this browser. */
    forget: () => {
      forgetPlacedOrders()
      setPlacedHere([])
    },
  }
}

const NONE: AddressValues[] = []
