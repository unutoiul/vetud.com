import { createStep, createWorkflow, StepResponse, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { bookContactValues, type BookContactRow, type BookEvent } from "../lib/book-contacts"
import { BOOK_CONTACT_MODULE } from "../modules/book-contact"
import type BookContactModuleService from "../modules/book-contact/service"

type Input = { email: string; event: BookEvent }

/**
 * Creates or updates the one book_contact row for an address (rules in bookContactValues). Two events for
 * a new address can arrive together (the pop-up and the checkout), so a clash on the unique email is
 * retried as an update. There is nothing to undo: running a step twice gives the same row.
 */
const recordBookContactStep = createStep("record-book-contact", async ({ email, event }: Input, { container }) => {
  const service = container.resolve<BookContactModuleService>(BOOK_CONTACT_MODULE)
  const find = async () => (await service.listBookContacts({ email }))[0]
  const save = async (existing: Awaited<ReturnType<typeof find>>) => {
    const values = bookContactValues(existing as BookContactRow | undefined, event)
    return existing
      ? service.updateBookContacts({ id: existing.id, ...values })
      : service.createBookContacts({ email, ...values })
  }
  try {
    return new StepResponse(await save(await find()))
  } catch (error) {
    const existing = await find()
    if (!existing) throw error
    return new StepResponse(await save(existing))
  }
})

export const recordBookContactWorkflow = createWorkflow("record-book-contact", (input: Input) => {
  return new WorkflowResponse(recordBookContactStep(input))
})
