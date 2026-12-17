/**
 * Who carries parcels to each country, and how many business days delivery usually takes there,
 * from the carriers' published tariffs and transit times (checked 18 December 2026). A country
 * that isn't listed shows no carrier and keeps the days written on its shipping option.
 */

export type Carrier = "dpd" | "fan" | "ups" | "fedex"
export type DayRange = { min: number; max: number }

/** Size of each logo as drawn, in its own proportions. */
export const CARRIER_LOGOS: Record<Carrier, { name: string; width: number; height: number }> = {
  dpd: { name: "DPD", width: 58, height: 24 },
  fan: { name: "FAN Courier", width: 53, height: 32 },
  ups: { name: "UPS", width: 27, height: 32 },
  fedex: { name: "FedEx", width: 59, height: 18 },
}

type Destination = {
  carriers: Carrier[]
  /** Days for the standard service. Left out, and for express: the option's own text stands. */
  standard?: [number, number]
}

const EU: Carrier[] = ["dpd", "fan"]
/** Countries DPD and FAN Courier publish no price for. */
const FEDEX: Carrier[] = ["fedex"]

const DESTINATIONS: Record<string, Destination> = {
  at: { carriers: EU, standard: [3, 5] },
  be: { carriers: EU, standard: [3, 5] },
  bg: { carriers: EU, standard: [2, 5] },
  cy: { carriers: FEDEX, standard: [3, 4] },
  cz: { carriers: EU, standard: [2, 5] },
  de: { carriers: EU, standard: [3, 5] },
  dk: { carriers: EU, standard: [4, 6] },
  ee: { carriers: EU, standard: [6, 8] },
  es: { carriers: EU, standard: [4, 6] },
  fi: { carriers: EU, standard: [7, 8] },
  fr: { carriers: EU, standard: [4, 6] },
  gr: { carriers: EU, standard: [2, 5] },
  hr: { carriers: EU, standard: [2, 5] },
  hu: { carriers: EU, standard: [2, 5] },
  ie: { carriers: FEDEX, standard: [2, 4] },
  it: { carriers: EU, standard: [4, 6] },
  lt: { carriers: EU, standard: [6, 8] },
  lu: { carriers: EU, standard: [4, 6] },
  lv: { carriers: EU, standard: [6, 8] },
  mt: { carriers: FEDEX, standard: [4, 5] },
  nl: { carriers: EU, standard: [4, 6] },
  pl: { carriers: EU, standard: [2, 5] },
  pt: { carriers: EU, standard: [5, 7] },
  ro: { carriers: EU, standard: [1, 2] },
  se: { carriers: EU, standard: [6, 8] },
  si: { carriers: EU, standard: [2, 5] },
  sk: { carriers: EU, standard: [2, 5] },
  ch: { carriers: FEDEX, standard: [2, 4] },
  gb: { carriers: FEDEX, standard: [2, 4] },
  no: { carriers: FEDEX, standard: [2, 4] },
  // US orders ship from the US warehouse (lib/warehouses.ts), so the shop's own delivery days apply.
  us: { carriers: ["ups", "fedex"] },
}

const destination = (country: string | null | undefined) => DESTINATIONS[country?.toLowerCase() ?? ""]

export function carriersFor(country: string | null | undefined): Carrier[] {
  return destination(country)?.carriers ?? []
}

/** Days for a shipping option (`service` is its type code) to a country, when known. */
export function transitDays(country: string | null | undefined, service: string | null | undefined): DayRange | null {
  const days = service === "standard" ? destination(country)?.standard : undefined
  return days ? { min: days[0], max: days[1] } : null
}
