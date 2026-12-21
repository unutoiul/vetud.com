import { ModuleProvider, Modules } from "@medusajs/framework/utils"
import AmbossProvider from "./service"

export default ModuleProvider(Modules.PAYMENT, { services: [AmbossProvider] })
