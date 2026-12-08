import { StepResponse } from "@medusajs/framework/workflows-sdk"
import { completeCartWorkflow } from "@medusajs/medusa/core-flows"
import { validateBlueSnapCart } from "../../lib/bluesnap-cart"
import { validateNmiCart } from "../../lib/nmi-cart"

// A workflow hook takes a single handler, so every card provider's pre-order check runs here.
completeCartWorkflow.hooks.validate(async ({ cart }) => {
  validateNmiCart(cart)
  validateBlueSnapCart(cart)
  return new StepResponse()
})
