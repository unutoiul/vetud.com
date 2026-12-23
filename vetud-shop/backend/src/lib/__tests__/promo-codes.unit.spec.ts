import type { MedusaContainer } from "@medusajs/framework/types"
import { findPercentCode, percentCodeOf, type PromotionCodeRow } from "../promo-codes"

describe("percentCodeOf", () => {
  const day = 24 * 60 * 60 * 1000
  const at = (offset: number) => new Date(Date.now() + offset).toISOString()
  const kristian: PromotionCodeRow = {
    code: "KRISTIAN",
    status: "active",
    is_automatic: false,
    limit: null,
    used: 0,
    rules: [],
    application_method: { type: "percentage", value: 5, target_type: "order", target_rules: [] },
    campaign: null,
  }

  it("honours an active percentage code with no conditions", () => {
    expect(percentCodeOf(kristian)).toEqual({ code: "KRISTIAN", percent: 5 })
    // Medusa returns numeric columns as text sometimes.
    expect(
      percentCodeOf({ ...kristian, application_method: { ...kristian.application_method, value: "12.5" } }),
    ).toEqual({ code: "KRISTIAN", percent: 12.5 })
  })

  it("refuses codes that are off, automatic, fixed-amount, for shipping or conditional", () => {
    expect(percentCodeOf({ ...kristian, status: "inactive" })).toBeNull()
    expect(percentCodeOf({ ...kristian, status: "draft" })).toBeNull()
    expect(percentCodeOf({ ...kristian, is_automatic: true })).toBeNull()
    expect(
      percentCodeOf({ ...kristian, application_method: { type: "fixed", value: 5, target_type: "order" } }),
    ).toBeNull()
    expect(
      percentCodeOf({
        ...kristian,
        application_method: { type: "percentage", value: 5, target_type: "shipping_methods" },
      }),
    ).toBeNull()
    expect(percentCodeOf({ ...kristian, rules: [{ id: "prorul_1" }] })).toBeNull()
    expect(
      percentCodeOf({
        ...kristian,
        application_method: {
          ...kristian.application_method,
          target_type: "items",
          target_rules: [{ id: "prorul_2" }],
        },
      }),
    ).toBeNull()
  })

  it("refuses used-up codes and codes outside their campaign", () => {
    expect(percentCodeOf({ ...kristian, limit: 3, used: 3 })).toBeNull()
    expect(percentCodeOf({ ...kristian, limit: 3, used: 2 })).toEqual({ code: "KRISTIAN", percent: 5 })
    expect(percentCodeOf({ ...kristian, campaign: { starts_at: at(day), ends_at: null } })).toBeNull()
    expect(percentCodeOf({ ...kristian, campaign: { starts_at: at(-2 * day), ends_at: at(-day) } })).toBeNull()
    expect(
      percentCodeOf({
        ...kristian,
        campaign: { starts_at: at(-day), ends_at: at(day), budget: { type: "usage", limit: 10, used: 10 } },
      }),
    ).toBeNull()
    expect(
      percentCodeOf({
        ...kristian,
        campaign: { starts_at: at(-day), ends_at: at(day), budget: { type: "use_by_attribute", limit: 1, used: 5 } },
      }),
    ).toEqual({ code: "KRISTIAN", percent: 5 })
  })
})

describe("findPercentCode", () => {
  it("looks the code up in capitals", async () => {
    let filters: unknown
    const container = {
      resolve: () => ({
        graph: async (args: { filters: unknown }) => {
          filters = args.filters
          return { data: [] }
        },
      }),
    } as unknown as MedusaContainer
    expect(await findPercentCode(container, "  kristian ")).toBeNull()
    expect(filters).toEqual({ code: "KRISTIAN" })
  })
})
