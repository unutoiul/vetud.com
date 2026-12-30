import { model } from "@medusajs/framework/utils"
import { SHOP_STATUSES } from "../../../lib/shop-contacts"

/**
 * One row per email address known to the shop, with how far that person got (owner request 2026-12-30):
 * looking (left an email only), started (began checkout), ordered (not paid yet) or paid (a customer).
 * Everything here is worked out from the carts, orders and payments (lib/shop-contacts.ts), so it can
 * always be rebuilt. The same status is on their Resend contact as "shop_status". It is not a mailing
 * list: starting a checkout is no consent to be mailed offers.
 */
const ShopContact = model
  .define("shop_contact", {
    id: model.id({ prefix: "shc" }).primaryKey(),
    email: model.text(),
    status: model.enum([...SHOP_STATUSES]).default("looking"),
    // Where we first got the address: the pop-up, a new account, or the checkout.
    source: model.enum(["newsletter", "account", "checkout"]),
    country: model.text().nullable(),
    started_at: model.dateTime().nullable(),
    ordered_at: model.dateTime().nullable(),
    paid_at: model.dateTime().nullable(),
    // Orders that weren't cancelled, and the number of the latest one.
    orders: model.number().default(0),
    last_order: model.number().nullable(),
    // When they last moved a step, for sorting.
    last_step_at: model.dateTime(),
    // What Resend was last told ("paid:US"); anything else is sent again by the hourly job.
    resend_state: model.text().nullable(),
  })
  .indexes([
    { name: "IDX_shop_contact_email", on: ["email"], unique: true, where: "deleted_at IS NULL" },
    { on: ["status"] },
  ])

export default ShopContact
