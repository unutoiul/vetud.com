import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SHOP_STATUSES, type ShopStatus } from "../../../lib/shop-contacts"
import { SHOP_CONTACT_MODULE } from "../../../modules/shop-contact"
import type ShopContactModuleService from "../../../modules/shop-contact/service"

const PAGE_SIZE = 50

/**
 * GET /admin/shop-contacts?status=looking|started|ordered|paid&offset=0: everyone who gave the shop an
 * email address, latest step first, with how many people are at each step.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<ShopContactModuleService>(SHOP_CONTACT_MODULE)
  const status = SHOP_STATUSES.find((value) => value === req.query.status)
  const offset = Math.max(0, Math.floor(Number(req.query.offset) || 0))
  const [contacts, counts] = await Promise.all([
    service.listShopContacts(status ? { status } : {}, {
      order: { last_step_at: "DESC", id: "ASC" },
      skip: offset,
      take: PAGE_SIZE,
    }),
    Promise.all(
      SHOP_STATUSES.map(async (value) => {
        const [, count] = await service.listAndCountShopContacts({ status: value }, { select: ["id"], take: 1 })
        return [value, count] as const
      }),
    ),
  ])
  res.setHeader("Cache-Control", "private, no-store")
  res.json({
    contacts,
    counts: Object.fromEntries(counts) as Record<ShopStatus, number>,
    limit: PAGE_SIZE,
    offset,
  })
}
