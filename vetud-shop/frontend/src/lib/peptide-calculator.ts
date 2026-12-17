/**
 * The arithmetic behind /calculator. It suggests no amounts: every figure comes from what the visitor
 * picked. Amounts are in micrograms, volumes in millilitres, and "units" are the marks on a U-100
 * syringe (100 units = 1 ml), which are also the clicks of a standard pen for 3 ml cartridges.
 */
export type AmountUnit = "mcg" | "mg"
export type Container = "vial" | "pen"

export const MCG_PER_MG = 1000
export const UNITS_PER_ML = 100
/** The small glass vial most peptides come in and the cartridge most pens take both hold 3 ml. */
export const CONTAINER_ML = 3
/** A full 1 ml U-100 syringe. */
export const SYRINGE_UNITS = 100
/** Where the dial of many 3 ml pens stops. */
export const PEN_DIAL_UNITS = 60
/** Below this, being one line out changes the amount by more than a fifth. */
export const READABLE_UNITS = 5

/** The most common sizes, for one-tap choices. */
export const VIAL_SIZES_MG = [5, 10, 20, 40, 50]
export const WATER_ML = [1, 2, 3]
export const AMOUNTS_MCG = [250, 500, 1000, 2000, 5000]

const EPSILON = 1e-6
const round = (value: number, digits: number) => Number(value.toFixed(digits))

export type ParsedNumber = { value: number | null; problem?: "thousands" | "invalid" }

/**
 * Reads what was typed. "0,25" is 0.25, as in most of Europe. "1,000" could mean one or a thousand, a
 * thousandfold mistake, so it is refused instead of guessed.
 */
export function parseNumber(text: string): ParsedNumber {
  const input = text.replace(/\s/g, "")
  if (!input) return { value: null }
  if (/^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(input)) return { value: null, problem: "thousands" }
  if (!/^(\d+([.,]\d*)?|[.,]\d+)$/.test(input)) return { value: null, problem: "invalid" }
  const value = Number(input.replace(",", "."))
  return Number.isFinite(value) && value > 0 ? { value } : { value: null }
}

export const toMcg = (value: number, unit: AmountUnit) => (unit === "mg" ? value * MCG_PER_MG : value)

/** "250 mcg" below a milligram, "2.5 mg" from there up. */
export function formatAmount(mcg: number): string {
  if (mcg >= MCG_PER_MG - EPSILON) return `${round(mcg / MCG_PER_MG, 2)} mg`
  return `${round(mcg, mcg >= 100 ? 0 : 1)} mcg`
}
export const formatUnits = (units: number) => String(round(units, units < 1 ? 2 : 1))
export const formatMl = (ml: number) => `${round(ml, 3)} ml`

export type Mix = { mg: number; waterMl: number }
export const mcgPerMl = ({ mg, waterMl }: Mix) => (mg * MCG_PER_MG) / waterMl
export const mcgPerUnit = (mix: Mix) => mcgPerMl(mix) / UNITS_PER_ML

/** Full 1 ml syringes of water that fill the vial or the pen cartridge. */
export const syringesToFill = (waterMl: number) => Math.ceil(waterMl / (SYRINGE_UNITS / UNITS_PER_ML) - EPSILON)

/** What one syringe, or one turn of the pen's dial, can measure. */
export const maxUnits = (container: Container) => (container === "pen" ? PEN_DIAL_UNITS : SYRINGE_UNITS)

export type Measure = {
  units: number
  ml: number
  /** How many times this amount is in the vial or cartridge. */
  times: number
  problem: "over-vial" | "over-max" | "too-small" | "between" | null
  /** Full syringes, or full turns of the dial, and the units left for a last one. */
  full: number
  rest: number
  /** The nearest whole unit and what it gives. Halfway goes down, never to the larger amount. */
  nearest: { units: number; mcg: number }
}

export function measure(mix: Mix, amountMcg: number, container: Container): Measure {
  const perUnit = mcgPerUnit(mix)
  const units = amountMcg / perUnit
  const max = maxUnits(container)
  const full = Math.floor(units / max + EPSILON)
  const nearest = Math.max(1, Math.ceil(units - 0.5 - EPSILON))
  return {
    units,
    ml: units / UNITS_PER_ML,
    times: Math.floor((mix.mg * MCG_PER_MG) / amountMcg + EPSILON),
    problem:
      amountMcg > mix.mg * MCG_PER_MG * (1 + EPSILON)
        ? "over-vial"
        : units > max + EPSILON
          ? "over-max"
          : units < READABLE_UNITS - EPSILON
            ? "too-small"
            : Math.abs(units - nearest) > 0.05
              ? "between"
              : null,
    full,
    rest: Math.max(0, round(units - full * max, 3)),
    nearest: { units: nearest, mcg: nearest * perUnit },
  }
}

/** Another of the water choices that measures this amount without a problem, nearest to the current one. */
export function suggestWater(mix: Mix, amountMcg: number, container: Container): number | null {
  const fits = WATER_ML.filter(
    (waterMl) => waterMl !== mix.waterMl && !measure({ ...mix, waterMl }, amountMcg, container).problem,
  )
  return fits.sort((a, b) => Math.abs(a - mix.waterMl) - Math.abs(b - mix.waterMl))[0] ?? null
}
