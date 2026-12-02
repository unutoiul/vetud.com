import { bookPageUrl, offerToken, readOfferToken } from "../book"

describe("book links", () => {
  const saved = { ...process.env }
  beforeEach(() => {
    process.env.STOREFRONT_URL = "https://www.vetud.com/"
    process.env.JWT_SECRET = "test-secret"
  })
  afterAll(() => {
    process.env = saved
  })

  it("sends vetud.com's visitors to their language's book page", () => {
    expect(bookPageUrl({ site: "education", locale: "fr" })).toBe("https://www.vetud.com/fr/book")
  })

  it("sends the shop's visitors to vetud.com's English book page, where the book is paid for", () => {
    expect(bookPageUrl({ site: "shop", locale: "de", country: "de" })).toBe("https://www.vetud.com/en/book")
  })

  it("reads back the address in a link's token", () => {
    expect(readOfferToken(offerToken(" Reader@Example.com "))).toBe("reader@example.com")
    expect(readOfferToken("forged.123.abc")).toBeNull()
  })
})
