import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { BOOK_CONTACT_MODULE } from "../modules/book-contact"
import type BookContactModuleService from "../modules/book-contact/service"

type Input = {
  email: string
  /** "sent": the shop's email went out. "stopped": they unsubscribed, now or before. */
  event: "sent" | "stopped"
}

/**
 * Notes on the book_contact row what happened with the shop's email. True when the person had agreed to
 * it on the book form. Running it twice keeps the first time, so there is nothing to undo.
 */
const markShopEmailStep = createStep("mark-shop-email", async ({ email, event }: Input, { container }) => {
  const service = container.resolve<BookContactModuleService>(BOOK_CONTACT_MODULE)
  const [contact] = await service.listBookContacts({ email })
  if (!contact?.shop_email_agreed_at) return new StepResponse(false)
  const column = event === "sent" ? "shop_email_sent_at" : "shop_email_stopped_at"
  if (!contact[column]) await service.updateBookContacts({ id: contact.id, [column]: new Date() })
  return new StepResponse(true)
})

export const markShopEmailWorkflow = createWorkflow("mark-shop-email", (input: Input) => {
  return new WorkflowResponse(markShopEmailStep(input))
})
