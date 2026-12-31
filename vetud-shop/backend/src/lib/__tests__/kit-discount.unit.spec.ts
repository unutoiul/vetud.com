import {
  countKitVials,
  isKitVial,
  KIT_TIER_ATTRIBUTE,
  KIT_TIERS,
  kitTierFor,
  kitTiersOf,
  type KitPromotionRow,
} from "../kit-discount"

describe("isKitVial", () => {
  const line = (product_handle: string, Format?: string, variant_title?: string) => ({
    product_handle,
    variant_title,
    variant_option_values: Format ? { Format } : null,
  })

  it("counts research vials only", () => {
    expect(isKitVial(line("bpc-157", "Vial"))).toBe(true)
    for (const format of ["Dual-chamber vial", "Pen kit box", "Nasal spray", "Set of 10 vials"])
      expect(isKitVial(line("bpc-157", format))).toBe(false)
    expect(isKitVial(line("bacteriostatic-water", "Vial"))).toBe(false)
    expect(isKitVial(line("u-100-syringes", undefined, "Box of 10"))).toBe(false)
    expect(isKitVial({ product_handle: null, variant_title: "Vial · 5 mg" })).toBe(false)
  })

  it("reads the title of lines saved without option values", () => {
    expect(isKitVial(line("bpc-157", undefined, "Vial · 5 mg"))).toBe(true)
    expect(isKitVial(line("bpc-157", undefined, "Dual-chamber vial · 5 mg"))).toBe(false)
  })
})

describe("countKitVials", () => {
  it("adds up quantities, whatever number type they come as", () => {
    const vial = { product_handle: "bpc-157", variant_option_values: { Format: "Vial" } }
    expect(
      countKitVials([
        { ...vial, quantity: 3 },
        { ...vial, product_handle: "tb-500", quantity: "2" },
        { product_handle: "bacteriostatic-water", variant_option_values: { Format: "Vial" }, quantity: 10 },
      ]),
    ).toBe(5)
    expect(countKitVials(undefined)).toBe(0)
  })
})

describe("kitTierFor", () => {
  it("gives the highest step reached", () => {
    expect(kitTierFor(4, KIT_TIERS)).toBeNull()
    expect(kitTierFor(5, KIT_TIERS)?.min_vials).toBe(5)
    expect(kitTierFor(9, KIT_TIERS)?.min_vials).toBe(5)
    expect(kitTierFor(10, KIT_TIERS)?.min_vials).toBe(10)
    expect(kitTierFor(60, [...KIT_TIERS].reverse())?.min_vials).toBe(10)
  })
})

describe("kitTiersOf", () => {
  const step = (min: number, value: number, more: Partial<KitPromotionRow> = {}): KitPromotionRow => ({
    code: `KIT-${min}`,
    status: "active",
    is_automatic: true,
    application_method: { type: "percentage", value },
    rules: [{ attribute: KIT_TIER_ATTRIBUTE, values: [{ value: String(min) }] }],
    campaign: null,
    ...more,
  })

  it("reads the running steps, smallest first", () => {
    expect(kitTiersOf([step(10, 20), step(5, 10)])).toEqual([
      { min_vials: 5, percent_off: 10 },
      { min_vials: 10, percent_off: 20 },
    ])
  })

  it("leaves out steps that are off, ended, not started, or not a kit step", () => {
    const now = new Date("2027-01-10T00:00:00Z")
    expect(
      kitTiersOf(
        [
          step(5, 10, { status: "inactive" }),
          step(5, 10, { is_automatic: false }),
          step(5, 10, { rules: [] }),
          step(5, 0),
          step(5, 10, { application_method: { type: "fixed", value: 10 } }),
          step(5, 10, { campaign: { ends_at: "2027-01-09T00:00:00Z" } }),
          step(5, 10, { campaign: { starts_at: "2027-01-11T00:00:00Z" } }),
        ],
        now,
      ),
    ).toEqual([])
  })
})
