import { Module } from "@medusajs/framework/utils"
import BookContactModuleService from "./service"

export const BOOK_CONTACT_MODULE = "bookContact"

export default Module(BOOK_CONTACT_MODULE, { service: BookContactModuleService })
