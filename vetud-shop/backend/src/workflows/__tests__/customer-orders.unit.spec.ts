import type { MedusaContainer, OrderDTO } from "@medusajs/framework/types"
import { projectCustomerOrders } from "../list-customer-orders"

it("labels Wise and online orders without reading payments, then drops every internal relation", async () => {
  const resolve = jest.fn()
  const container = { resolve } as unknown as MedusaContainer
  const orders = [
    {
      id: "order_wise",
      payment_status: "not_paid",
      payment_collections: [
        { payments: [{ id: "pay_wise", provider_id: "pp_system_default", data: { secret: "private" } }] },
      ],
    },
    {
      id: "order_crypto",
      payment_status: "captured",
      payment_collections: [
        { payments: [{ id: "pay_crypto", provider_id: "pp_makepay_makepay", data: { secret: "private" } }] },
      ],
    },
  ] as unknown as OrderDTO[]
  const result = await projectCustomerOrders(orders, container)
  expect(result).toEqual([
    { id: "order_wise", payment_status: "not_paid", payment_summary: { method: "manual" } },
    { id: "order_crypto", payment_status: "captured", payment_summary: { method: "online" } },
  ])
  expect(JSON.stringify(result)).not.toMatch(/private|token|metadata|payment_collections/)
  expect(resolve).not.toHaveBeenCalled()
})

it("calls an order with no payment yet unknown", async () => {
  const container = { resolve: jest.fn() } as unknown as MedusaContainer
  await expect(projectCustomerOrders([], container)).resolves.toEqual([])
  await expect(
    projectCustomerOrders([{ id: "order_new", payment_collections: [] }] as unknown as OrderDTO[], container),
  ).resolves.toEqual([{ id: "order_new", payment_summary: { method: "unknown" } }])
})
