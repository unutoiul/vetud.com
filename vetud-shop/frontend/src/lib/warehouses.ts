/**
 * Where orders ship from (owner, 2026-12-18): the shop has warehouses in the EU and the US, and
 * orders to the US ship from the US one. Nothing is said about which warehouse serves any other
 * country until the owner says so.
 */
export function shipsFromUsWarehouse(countryCode: string | null | undefined): boolean {
  return countryCode?.toLowerCase() === "us"
}
