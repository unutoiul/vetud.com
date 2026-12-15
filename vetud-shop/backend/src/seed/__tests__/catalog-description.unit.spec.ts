import { catalogDescription, DUAL_CHAMBER_PRODUCTS } from "../dual-chamber-catalog"

const descriptionOf = (handle: string) => DUAL_CHAMBER_PRODUCTS.find((product) => product.handle === handle)!.description

describe("catalog descriptions of nasal sprays", () => {
  it("names the spray, the dual-chamber pen and the vial for Semax, Selank and DSIP", () => {
    for (const handle of ["semax", "selank", "dsip"]) {
      const text = catalogDescription(handle, descriptionOf(handle))
      expect(text).toContain(
        "Choose the nasal spray, a 10 ml bottle in the VETUD box; a dual-chamber pen, with the powder and bacteriostatic water kept in separate chambers of one cartridge; or a vial of freeze-dried powder.",
      )
      expect(text).toContain("Supplied for laboratory research use only.")
    }
  })

  it("names only the spray and the vial for PT-141, which has no dual-chamber pen", () => {
    expect(catalogDescription("pt-141", descriptionOf("pt-141"))).toContain(
      "Choose the nasal spray, a 10 ml bottle in the VETUD box, or a vial of freeze-dried powder.",
    )
  })

  it("leaves other products and already rewritten descriptions alone", () => {
    expect(catalogDescription("bpc-157", descriptionOf("bpc-157"))).toBe(descriptionOf("bpc-157"))
    const once = catalogDescription("dsip", descriptionOf("dsip"))
    expect(catalogDescription("dsip", once)).toBe(once)
  })
})
