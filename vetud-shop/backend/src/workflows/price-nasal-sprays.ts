import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { NASAL_SPRAY, NASAL_SPRAY_PRICES } from "../seed/dual-chamber-catalog"

type PriceRow = {
  id: string
  currency_code: string
  amount: number
  price_list_id?: string | null
  min_quantity?: unknown
  max_quantity?: unknown
  price_rules?: unknown[] | null
}
type ProductRow = {
  handle: string
  variants?: { id: string; title: string; price_set?: { prices?: PriceRow[] } | null }[]
}
type PriceChange = { id: string; handle: string; variant: string; previous: number; amount: number }

// Medusa generates `updatePrices` for the Price model, but the typed interface leaves it out.
// Unlike `updatePriceSets`, it changes only the rows it's given (see sync-currency-prices.ts).
type PriceRowUpdater = { updatePrices(data: { id: string; amount: number }[]): Promise<unknown> }

/** A price that applies to everyone: not from a price list (sales), no rules, no quantity limits. */
const isRegular = (price: PriceRow) =>
  !price.price_list_id && !price.price_rules?.length && price.min_quantity == null && price.max_quantity == null

/**
 * Sets the regular USD price of each nasal spray listed in NASAL_SPRAY_PRICES. Only that one price row
 * changes; other currencies follow from USD (sync-currency-prices) and the storewide sale recalculates
 * on its own. Sprays already at their price are left alone; compensation puts the old amounts back.
 */
const setNasalSprayPricesStep = createStep(
  "set-nasal-spray-prices",
  async (_input: Record<string, never>, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "product",
      fields: [
        "handle",
        "variants.id",
        "variants.title",
        "variants.price_set.prices.*",
        "variants.price_set.prices.price_rules.*",
      ],
      filters: { handle: Object.keys(NASAL_SPRAY_PRICES.usd) },
    })
    const changes: PriceChange[] = []
    for (const [handle, amounts] of Object.entries(NASAL_SPRAY_PRICES.usd)) {
      const product = (data as unknown as ProductRow[]).find((row) => row.handle === handle)
      // Not imported in this database: nothing to price.
      if (!product) continue
      for (const [amount, usd] of Object.entries(amounts)) {
        const title = `${NASAL_SPRAY.title} · ${amount}`
        const variant = product.variants?.find((item) => item.title === title)
        if (!variant) throw new MedusaError(MedusaError.Types.NOT_FOUND, `${handle} has no "${title}" variant`)
        const rows = (variant.price_set?.prices ?? []).filter(
          (price) => price.currency_code === "usd" && isRegular(price),
        )
        if (rows.length !== 1)
          throw new MedusaError(
            MedusaError.Types.UNEXPECTED_STATE,
            `${handle} "${title}" needs exactly one regular USD price, found ${rows.length}`,
          )
        const previous = Number(rows[0].amount)
        if (previous !== usd) changes.push({ id: rows[0].id, handle, variant: title, previous, amount: usd })
      }
    }
    if (changes.length) {
      const pricing = container.resolve(Modules.PRICING) as unknown as PriceRowUpdater
      await pricing.updatePrices(changes.map(({ id, amount }) => ({ id, amount })))
    }
    return new StepResponse(
      changes.map(({ handle, variant, previous, amount }) => ({ handle, variant, previousUsd: previous, usd: amount })),
      changes,
    )
  },
  async (changes, { container }) => {
    if (!changes?.length) return
    const pricing = container.resolve(Modules.PRICING) as unknown as PriceRowUpdater
    await pricing.updatePrices(changes.map(({ id, previous }) => ({ id, amount: previous })))
  },
)

export const priceNasalSpraysWorkflow = createWorkflow("price-nasal-sprays", (input: Record<string, never>) => {
  return new WorkflowResponse(setNasalSprayPricesStep(input))
})
