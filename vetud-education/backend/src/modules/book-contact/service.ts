import { MedusaService } from "@medusajs/framework/utils"
import BookContact from "./models/book-contact"

class BookContactModuleService extends MedusaService({ BookContact }) {}

export default BookContactModuleService
