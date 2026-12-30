import { Module } from "@medusajs/framework/utils"
import ShopContactModuleService from "./service"

/** How far each email address got in the shop: looking, started, ordered or paid (table shop_contact). */
export const SHOP_CONTACT_MODULE = "shopContact"

export default Module(SHOP_CONTACT_MODULE, { service: ShopContactModuleService })
