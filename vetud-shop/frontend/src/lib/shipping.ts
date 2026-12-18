/** A missing quote is unavailable, never free. Zero is a valid quoted price. */
export function hasShippingPrice(option: { amount?: number | null }) {
  return typeof option.amount === "number" && Number.isFinite(option.amount) && option.amount >= 0
}

type Days = { min: number; max: number }

/** Orders leave 1–2 business days after payment (shipping policy), before the courier's days start. */
export const DISPATCH_DAYS: Days = { min: 1, max: 2 }

/** Days no courier delivers, in every country we ship to most (month-day). */
const HOLIDAYS = new Set(["12-25", "12-26", "1-1"])

/** The date `days` business days after `from`: weekends, Christmas and New Year's Day don't count. */
export function addBusinessDays(from: Date, days: number) {
  const date = new Date(from)
  for (let left = days; left > 0;) {
    date.setDate(date.getDate() + 1)
    const weekend = date.getDay() === 0 || date.getDay() === 6
    if (!weekend && !HOLIDAYS.has(`${date.getMonth() + 1}-${date.getDate()}`)) left -= 1
  }
  return date
}

/** The first and last day a parcel ordered now should arrive: our packing days, then the courier's. */
export function arrivalDates(transit: Days, from = new Date()) {
  return {
    first: addBusinessDays(from, DISPATCH_DAYS.min + transit.min),
    last: addBusinessDays(from, DISPATCH_DAYS.max + transit.max),
  }
}

type Offer = { id: string; amount: number; days: Days | null }

/**
 * The delivery options worth choosing between. One that costs more and isn't faster than another is
 * left out: in Romania, Standard and Express both take 1–2 business days.
 */
export function worthOffering<T extends Offer>(offers: T[]): T[] {
  return offers.filter(
    (offer) =>
      !offers.some(
        (other) =>
          other.amount < offer.amount &&
          other.days &&
          offer.days &&
          other.days.min <= offer.days.min &&
          other.days.max <= offer.days.max,
      ),
  )
}
