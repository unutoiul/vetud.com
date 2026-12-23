import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/**
 * Discount codes are Medusa promotions (Admin > Promotions). The shop's cart applies them itself;
 * the BeSlimNow page (be-slim-now/, its own order form) asks GET /beslimnow/promotions/:code and
 * honours the same codes, so a code made, changed or switched off in Admin counts on both sites.
 */

/** A code BeSlimNow can honour: a percentage off the whole order. */
export type PercentCode = { code: string; percent: number }

type IdRow = { id?: string | null } | null

export type PromotionCodeRow = {
  code?: string | null
  status?: string | null
  is_automatic?: boolean | null
  limit?: number | null
  used?: number | null
  rules?: IdRow[] | null
  application_method?: {
    type?: string | null
    value?: number | string | null
    target_type?: string | null
    target_rules?: IdRow[] | null
  } | null
  campaign?: {
    starts_at?: Date | string | null
    ends_at?: Date | string | null
    budget?: { type?: string | null; limit?: number | string | null; used?: number | string | null } | null
  } | null
}

const time = (value: Date | string | null | undefined, fallback: number) =>
  value ? new Date(value).getTime() : fallback

/** Codes are stored and typed in capitals (the shop's cart field upper-cases them too). */
export const normalizeCode = (raw: string) => raw.trim().toUpperCase()

/**
 * The discount a promotion gives on BeSlimNow, or null when it doesn't count there: it must be
 * active, typed in by the buyer (not automatic), a percentage off the order or every item, with no
 * conditions (rules), inside its campaign's dates and under its usage limits.
 * Conditions are left out because BeSlimNow has no cart, products or customers to check them against.
 */
export function percentCodeOf(row: PromotionCodeRow, now = Date.now()): PercentCode | null {
  const method = row.application_method
  const percent = Number(method?.value)
  if (!row.code || row.status !== "active" || row.is_automatic) return null
  if (method?.type !== "percentage" || !["order", "items"].includes(method.target_type ?? "")) return null
  if (!Number.isFinite(percent) || percent <= 0 || percent >= 100) return null
  if ((row.rules ?? []).some(Boolean) || (method.target_rules ?? []).some(Boolean)) return null
  if (row.limit != null && Number(row.used ?? 0) >= row.limit) return null

  const campaign = row.campaign
  if (campaign) {
    if (time(campaign.starts_at, -Infinity) > now || now >= time(campaign.ends_at, Infinity)) return null
    // Usage and spend budgets count for everyone; the per-customer kinds can't be checked here.
    const budget = campaign.budget
    if (budget && ["usage", "spend"].includes(budget.type ?? "") && budget.limit != null) {
      if (Number(budget.used ?? 0) >= Number(budget.limit)) return null
    }
  }
  return { code: normalizeCode(row.code), percent }
}

/** Looks a typed code up in Medusa; null when there is no such code or it doesn't count on BeSlimNow. */
export async function findPercentCode(container: MedusaContainer, raw: string): Promise<PercentCode | null> {
  const code = normalizeCode(raw)
  if (!code || code.length > 40) return null
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "promotion",
    fields: [
      "code",
      "status",
      "is_automatic",
      "limit",
      "used",
      "rules.id",
      "application_method.type",
      "application_method.value",
      "application_method.target_type",
      "application_method.target_rules.id",
      "campaign.starts_at",
      "campaign.ends_at",
      "campaign.budget.type",
      "campaign.budget.limit",
      "campaign.budget.used",
    ],
    filters: { code },
  })
  const row = (data as PromotionCodeRow[])[0]
  return row ? percentCodeOf(row) : null
}
