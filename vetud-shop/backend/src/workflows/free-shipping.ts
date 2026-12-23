import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import type { MedusaContainer, PricingTypes } from "@medusajs/framework/types"
import { BASE_CURRENCY, getExchangeRates } from "../lib/currencies"
import { FREE_SHIPPING_OPTION_TYPE, freeShippingThresholds, promisedThresholds } from "../lib/free-shipping"

export type SetFreeShippingInput = {
  /** Free Standard shipping from this cart total in US dollars, or null to turn free shipping off. */
  amount_usd: number | null
}

type RulePrice = { price_set_id: string; currency_code: string; value: number }
type Snapshot = { prices: RulePrice[]; thresholds: { region_id: string; value: unknown }[] }

type PriceWithRules = {
  id: string
  currency_code: string
  amount?: unknown
  price_rules?: { attribute: string; value: string | number }[] | null
}

/** The Standard shipping options' price sets, with their prices and price rules. */
async function standardPriceSets(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const [{ data: options }, { data: links }] = await Promise.all([
    query.graph({ entity: "shipping_option", fields: ["id", "type.code"] }),
    query.graph({ entity: "shipping_option_price_set", fields: ["shipping_option_id", "price_set_id"] }),
  ])
  const standard = new Set(
    options.filter((option) => option.type?.code === FREE_SHIPPING_OPTION_TYPE).map((option) => option.id),
  )
  const ids = (links as { shipping_option_id: string; price_set_id: string }[])
    .filter((link) => standard.has(link.shipping_option_id))
    .map((link) => link.price_set_id)
  if (!ids.length) return []
  return await container
    .resolve(Modules.PRICING)
    .listPriceSets({ id: ids }, { relations: ["prices", "prices.price_rules"] })
}

type StandardPriceSet = Awaited<ReturnType<typeof standardPriceSets>>[number]

const pricesOf = (set: StandardPriceSet) => (set.prices ?? []) as PriceWithRules[]
const totalRule = (price: PriceWithRules) => (price.price_rules ?? []).find((rule) => rule.attribute === "item_total")
const isFreeOverPrice = (price: PriceWithRules) => Boolean(totalRule(price))

/** The currencies a Standard option charges in: it can only be free where it has a price at all. */
const chargedCurrencies = (set: StandardPriceSet) =>
  new Set(
    pricesOf(set)
      .filter((price) => !(price.price_rules ?? []).length)
      .map((price) => price.currency_code.toLowerCase()),
  )

const freeOverSnapshot = (sets: StandardPriceSet[]): RulePrice[] =>
  sets.flatMap((set) =>
    pricesOf(set)
      .filter(isFreeOverPrice)
      .map((price) => ({
        price_set_id: set.id,
        currency_code: price.currency_code,
        value: Number(totalRule(price)!.value),
      })),
  )

/**
 * Whether every Standard option, in every delivery zone, really is free from what the site promises in
 * this currency. One zone without the price is enough for checkout to charge what the site calls free.
 */
function keepsPromise(sets: StandardPriceSet[], currency: string, threshold: number) {
  const charging = sets.filter((set) => chargedCurrencies(set).has(currency))
  return (
    charging.length > 0 &&
    charging.every((set) => {
      const free = pricesOf(set).filter(
        (price) => isFreeOverPrice(price) && price.currency_code.toLowerCase() === currency,
      )
      return free.length === 1 && Number(totalRule(free[0])!.value) === threshold && Number(free[0].amount) === 0
    })
  )
}

/** Replaces every "free over X" Standard price with the given thresholds (per currency). */
async function applyFreeOverPrices(container: MedusaContainer, thresholds: Record<string, number>) {
  const pricing = container.resolve(Modules.PRICING)
  const sets = await standardPriceSets(container)
  const old = sets.flatMap((set) =>
    pricesOf(set)
      .filter(isFreeOverPrice)
      .map((price) => price.id),
  )
  const add: PricingTypes.AddPricesDTO[] = sets.flatMap((set) => {
    const charged = chargedCurrencies(set)
    const prices = Object.entries(thresholds)
      .filter(([currency]) => charged.has(currency))
      .map(([currency_code, value]) => ({
        currency_code,
        amount: 0,
        rules: { item_total: [{ operator: "gte" as const, value }] },
      }))
    return prices.length ? [{ priceSetId: set.id, prices }] : []
  })
  if (old.length) await pricing.removePrices(old)
  if (add.length) await pricing.addPrices(add)
  return {
    removed: old.length,
    added: add.reduce((total, entry) => total + entry.prices.length, 0),
    options: sets.length,
  }
}

/** Puts the "free over X" prices back as they were. */
async function restoreFreeOverPrices(container: MedusaContainer, before: RulePrice[]) {
  const pricing = container.resolve(Modules.PRICING)
  const sets = await standardPriceSets(container)
  const current = sets.flatMap((set) =>
    pricesOf(set)
      .filter(isFreeOverPrice)
      .map((price) => price.id),
  )
  if (current.length) await pricing.removePrices(current)
  const bySet = new Map<string, RulePrice[]>()
  for (const price of before) bySet.set(price.price_set_id, [...(bySet.get(price.price_set_id) ?? []), price])
  if (!bySet.size) return
  await pricing.addPrices(
    [...bySet].map(([priceSetId, prices]) => ({
      priceSetId,
      prices: prices.map((price) => ({
        currency_code: price.currency_code,
        amount: 0,
        rules: { item_total: [{ operator: "gte" as const, value: price.value }] },
      })),
    })),
  )
}

/**
 * Sets free Standard shipping from one dollar amount, in every region and currency at once: the
 * storefront's threshold (region metadata) and the 0-priced shipping price that makes it free.
 * Undone as a whole if anything fails.
 */
export const setFreeShippingStep = createStep(
  "set-free-shipping",
  async (input: SetFreeShippingInput, { container }) => {
    const regionModule = container.resolve(Modules.REGION)
    const regions = await regionModule.listRegions({}, { select: ["id", "name", "currency_code", "metadata"] })
    const sets = await standardPriceSets(container)
    if (input.amount_usd !== null && !sets.length) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "There's no Standard shipping option to make free.")
    }

    const snapshot: Snapshot = {
      prices: freeOverSnapshot(sets),
      thresholds: regions.map((region) => ({ region_id: region.id, value: region.metadata?.free_shipping_threshold })),
    }

    // Only currencies Standard shipping is sold in: elsewhere the site would promise a free shipping
    // that checkout can't apply.
    const charged = new Set(sets.flatMap((set) => [...chargedCurrencies(set)]))
    const currencies = regions.map((region) => region.currency_code.toLowerCase()).filter((code) => charged.has(code))
    const needsRates = input.amount_usd !== null && currencies.some((code) => code !== BASE_CURRENCY)
    const thresholds =
      input.amount_usd === null
        ? {}
        : freeShippingThresholds(input.amount_usd, currencies, needsRates ? await getExchangeRates() : {})

    const prices = await applyFreeOverPrices(container, thresholds)
    const updated: { region: string; currency_code: string; threshold: number | null }[] = []
    for (const region of regions) {
      const value = thresholds[region.currency_code.toLowerCase()]
      // An empty string deletes the metadata key: no threshold, no progress bar.
      await regionModule.updateRegions(region.id, { metadata: { free_shipping_threshold: value ?? "" } })
      updated.push({ region: region.name, currency_code: region.currency_code, threshold: value ?? null })
    }
    return new StepResponse({ amount_usd: input.amount_usd, regions: updated, ...prices }, snapshot)
  },
  async (snapshot, { container }) => {
    if (!snapshot) return
    await restoreFreeOverPrices(container, snapshot.prices)
    const regionModule = container.resolve(Modules.REGION)
    for (const { region_id, value } of snapshot.thresholds) {
      await regionModule.updateRegions(region_id, {
        metadata: { free_shipping_threshold: typeof value === "number" ? value : "" },
      })
    }
  },
)

export const setFreeShippingWorkflow = createWorkflow("set-free-shipping", function (input: SetFreeShippingInput) {
  return new WorkflowResponse(setFreeShippingStep(input))
})

/**
 * Makes checkout charge what the site promises. The promise (a region's threshold) and the $0 price that
 * keeps it are stored apart, and shipping prices can be edited or a delivery zone added without the $0
 * price. Found on 2026-12-18: the live shop said "ships free" over $200 and still charged Standard.
 * Only adds what's missing: the thresholds stay as the site shows them, and nothing happens when free
 * shipping is off.
 */
export const repairFreeShippingStep = createStep(
  "repair-free-shipping",
  async (_input: Record<string, never>, { container }) => {
    const regions = await container
      .resolve(Modules.REGION)
      .listRegions({}, { select: ["id", "name", "currency_code", "metadata"] })
    const sets = await standardPriceSets(container)
    // Only currencies Standard is sold in can be kept free: the regions left in PLN, CHF and the like
    // (no countries) were flagged and "fixed" every hour without anything to fix.
    const sold = new Set(sets.flatMap((set) => [...chargedCurrencies(set)]))
    const promised = promisedThresholds(regions, sold)
    const broken = Object.entries(promised)
      .filter(([currency, threshold]) => !keepsPromise(sets, currency, threshold))
      .map(([currency]) => currency)
    if (!broken.length || !sets.length) return new StepResponse({ repaired: [] as string[] }, null)
    const before = freeOverSnapshot(sets)
    await applyFreeOverPrices(container, promised)
    return new StepResponse({ repaired: broken }, before)
  },
  async (before, { container }) => {
    if (before) await restoreFreeOverPrices(container, before)
  },
)

export const repairFreeShippingWorkflow = createWorkflow(
  "repair-free-shipping",
  function (input: Record<string, never>) {
    return new WorkflowResponse(repairFreeShippingStep(input))
  },
)

/** Runs the repair and logs what it fixed; used by the hourly job and the deploy migration. */
export async function repairFreeShipping(container: MedusaContainer) {
  const { result } = await repairFreeShippingWorkflow(container).run({ input: {} })
  if (result.repaired.length)
    container
      .resolve(ContainerRegistrationKeys.LOGGER)
      .warn(
        `Free shipping: Standard wasn't free as the site promises in ${result.repaired.join(", ").toUpperCase()}; fixed.`,
      )
  return result
}

/** What Admin shows: each region's threshold and whether its currency really ships free from it. */
export async function readFreeShipping(container: MedusaContainer) {
  const regions = await container
    .resolve(Modules.REGION)
    .listRegions({}, { select: ["id", "name", "currency_code", "metadata"] })
  const sets = await standardPriceSets(container)
  const sold = new Set(sets.flatMap((set) => [...chargedCurrencies(set)]))
  const usd = regions.find((region) => region.currency_code.toLowerCase() === BASE_CURRENCY)?.metadata
    ?.free_shipping_threshold
  return {
    amount_usd: typeof usd === "number" ? usd : null,
    standard_options: sets.length,
    regions: regions.map((region) => {
      const threshold =
        typeof region.metadata?.free_shipping_threshold === "number" ? region.metadata.free_shipping_threshold : null
      const currency = region.currency_code.toLowerCase()
      return {
        name: region.name,
        currency_code: region.currency_code,
        threshold,
        // Shown on the site and applied at checkout must agree; anything else is flagged in Admin. A
        // currency Standard isn't sold in has nothing to agree with (an emptied region).
        in_sync:
          threshold === null
            ? !sets.some((set) =>
                pricesOf(set).some((price) => isFreeOverPrice(price) && price.currency_code.toLowerCase() === currency),
              )
            : !sold.has(currency) || keepsPromise(sets, currency, threshold),
      }
    }),
  }
}
