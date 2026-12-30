import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BOOK_CONTACT_MODULE } from "../../../modules/book-contact"
import type BookContactModuleService from "../../../modules/book-contact/service"

const PAGE_SIZE = 50

/**
 * GET /admin/book-contacts?bought=true|false&offset=0: everyone who asked for the book, latest first,
 * with how many paid and how many only started.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve<BookContactModuleService>(BOOK_CONTACT_MODULE)
  const { bought } = req.query
  const filters = bought === "true" || bought === "false" ? { purchased: bought === "true" } : {}
  const offset = Math.max(0, Math.floor(Number(req.query.offset) || 0))
  const count = async (purchased: boolean) =>
    (await service.listAndCountBookContacts({ purchased }, { select: ["id"], take: 1 }))[1]
  const [contacts, paid, started] = await Promise.all([
    service.listBookContacts(filters, { order: { updated_at: "DESC", id: "ASC" }, skip: offset, take: PAGE_SIZE }),
    count(true),
    count(false),
  ])
  res.setHeader("Cache-Control", "private, no-store")
  res.json({ contacts, bought: paid, started, limit: PAGE_SIZE, offset })
}
