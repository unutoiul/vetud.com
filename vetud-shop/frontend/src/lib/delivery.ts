import { carriersFor, transitDays, type Carrier, type DayRange } from "./carriers"
import { shipsFromUsWarehouse } from "./warehouses"

/** EU member states: orders to them ship from inside the EU (owner, 2026-11-25), so no customs. */
const EU = new Set("at be bg cy cz de dk ee es fi fr gr hr hu ie it lt lu lv mt nl pl pt ro se si sk".split(" "))
/** Europe outside the EU, in the European delivery zones. */
const OTHER_EUROPE = new Set(["gb", "ch", "li", "no", "is"])
/** The delivery zone that ships to the United States also serves Canada and Australia. */
const US_ZONE = new Set(["us", "ca", "au"])

/**
 * Standard delivery days written on the shop's own shipping options (backend: seed-store.ts and
 * add-rest-of-world-delivery.ts), for countries whose courier times aren't listed in carriers.ts.
 */
const ZONE_DAYS = { near: { min: 3, max: 5 }, world: { min: 7, max: 14 } } satisfies Record<string, DayRange>

export type DeliveryPromise = {
  country: string
  carriers: Carrier[]
  /** Standard delivery, in business days after the parcel ships (packing days come first). */
  days: DayRange
  /** Where nothing is charged on arrival: US orders ship inside the US, EU orders inside the EU. */
  customs: "none-us" | "none-eu" | null
}

/** What the shop can promise about standard delivery to a country, from the same data checkout uses. */
export function deliveryPromise(countryCode: string): DeliveryPromise {
  const country = countryCode.toLowerCase()
  const near = EU.has(country) || OTHER_EUROPE.has(country) || US_ZONE.has(country)
  return {
    country,
    carriers: carriersFor(country),
    days: transitDays(country, "standard") ?? (near ? ZONE_DAYS.near : ZONE_DAYS.world),
    customs: shipsFromUsWarehouse(country) ? "none-us" : EU.has(country) ? "none-eu" : null,
  }
}
