import { readFileSync } from "node:fs"
import { join } from "node:path"
import { BESLIMNOW_PEN_PRICES, beslimnowAmount } from "../../seed/beslimnow-pen-prices"

describe("pens priced like BeSlimNow", () => {
  it("uses BeSlimNow's own euro and pound prices", () => {
    expect(beslimnowAmount("VTD-TZ2-BOX-20MG", 398, "eur")).toBe(339)
    expect(beslimnowAmount("VTD-RT-BOX-40MG", 688, "GBP")).toBe(509)
  })

  it("converts as usual once the USD price is changed in Admin, and for everything else", () => {
    expect(beslimnowAmount("VTD-TZ2-BOX-20MG", 350, "eur")).toBeUndefined()
    expect(beslimnowAmount("VTD-TZ2-BOX-20MG", 398, "chf")).toBeUndefined()
    expect(beslimnowAmount("VTD-TZ2-PEN-20MG", 398, "eur")).toBeUndefined()
    expect(beslimnowAmount(null, 398, "eur")).toBeUndefined()
  })

  it("matches the prices in be-slim-now/src/config/site.ts", () => {
    const site = readFileSync(join(__dirname, "../../../../../be-slim-now/src/config/site.ts"), "utf8")
    for (const currency of ["usd", "eur", "gbp"] as const) {
      const line = site.split("\n").find((text) => text.trim().startsWith(`${currency.toUpperCase()}: {`)) ?? ""
      const [tz20, tz40, rt20, rt40] = [...line.matchAll(/"(?:20|40)mg": (\d+)/g)].map((match) => Number(match[1]))
      expect({
        "VTD-TZ2-BOX-20MG": tz20,
        "VTD-TZ2-BOX-40MG": tz40,
        "VTD-RT-BOX-20MG": rt20,
        "VTD-RT-BOX-40MG": rt40,
      }).toEqual(Object.fromEntries(Object.entries(BESLIMNOW_PEN_PRICES).map(([sku, price]) => [sku, price[currency]])))
    }
  })
})
