import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { BESLIMNOW_PEN_PRICES } from "../seed/beslimnow-pen-prices"

type PriceRow = {
  id: string
  currency_code: string
  amount: number
  price_list_id?: string | null
  min_quantity?: unknown
  max_quantity?: unknown
  price_rules?: unknown[] | null
}
type VariantRow = { sku: string; price_set?: { prices?: PriceRow[] } | null }
type PriceChange = { id: string; sku: string; previous: number; amount: number }

// Medusa generates `updatePrices` for the Price model, but the typed interface leaves it out.
// Unlike `updatePriceSets`, it changes only the rows it's given (see sync-currency-prices.ts).
type PriceRowUpdater = { updatePrices(data: { id: string; amount: number }[]): Promise<unknown> }

/** A price that applies to everyone: not from a price list (sales), no rules, no quantity limits. */
const isRegular = (price: PriceRow) =>
  !price.price_list_id && !price.price_rules?.length && price.min_quantity == null && price.max_quantity == null

/**
 * Sets the regular USD price of each pen in BESLIMNOW_PEN_PRICES. Only those rows change: the other
 * currencies follow in sync-currency-prices and the storewide sale recalculates on its own. A pen that
 * isn't in this database, or doesn't have exactly one regular USD price, is reported and left alone.
 * Compensation puts the old amounts back.
 */
const setBeslimnowPenPricesStep = createStep(
  "set-beslimnow-pen-prices",
  async (_input: Record<string, never>, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "product_variant",
      fields: ["sku", "price_set.prices.*", "price_set.prices.price_rules.*"],
      filters: { sku: Object.keys(BESLIMNOW_PEN_PRICES) },
    })
    const changes: PriceChange[] = []
    const skipped: string[] = []
    for (const [sku, { usd }] of Object.entries(BESLIMNOW_PEN_PRICES)) {
      const variants = (data as unknown as VariantRow[]).filter((variant) => variant.sku === sku)
      const rows = variants.flatMap((variant) =>
        (variant.price_set?.prices ?? []).filter((price) => price.currency_code === "usd" && isRegular(price)),
      )
      if (rows.length !== 1) skipped.push(sku)
      else if (Number(rows[0].amount) !== usd)
        changes.push({ id: rows[0].id, sku, previous: Number(rows[0].amount), amount: usd })
    }
    if (changes.length) {
      const pricing = container.resolve(Modules.PRICING) as unknown as PriceRowUpdater
      await pricing.updatePrices(changes.map(({ id, amount }) => ({ id, amount })))
    }
    return new StepResponse(
      { changed: changes.map(({ sku, previous, amount }) => ({ sku, previousUsd: previous, usd: amount })), skipped },
      changes,
    )
  },
  async (changes, { container }) => {
    if (!changes?.length) return
    const pricing = container.resolve(Modules.PRICING) as unknown as PriceRowUpdater
    await pricing.updatePrices(changes.map(({ id, previous }) => ({ id, amount: previous })))
  },
)

export const priceBeslimnowPensWorkflow = createWorkflow(
  "price-beslimnow-pens",
  function (input: Record<string, never>) {
    return new WorkflowResponse(setBeslimnowPenPricesStep(input))
  },
)
