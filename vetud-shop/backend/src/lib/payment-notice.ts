type Collection = {
  payments?:
    | ({ provider_id?: string; data?: Record<string, unknown> | null; captured_at?: string | Date | null } | null)[]
    | null
  payment_sessions?: ({ provider_id?: string } | null)[] | null
}

/**
 * What the order email and Admin say about paying. The shop takes Wise (pp_system_default), Cash App
 * (Amboss) and MakePay crypto; the last two confirm themselves online.
 */
export function paymentNotice(collections?: (Collection | null)[] | null) {
  const payments =
    collections?.flatMap((collection) => collection?.payments ?? []).filter((payment) => payment !== null) ?? []
  if (payments.some((payment) => payment.provider_id && payment.provider_id !== "pp_system_default")) {
    return {
      manual_payment: false,
      payment_summary:
        "Your order uses online checkout. Complete any remaining payment steps with your selected provider. We will ship after payment is confirmed.",
      admin_payment_action:
        "Verify the online payment has completed before shipping. Do not request an additional bank transfer.",
    }
  }
  return {
    manual_payment: true,
    payment_summary:
      "We have received your order and reserved the stock. Pay with Wise using the QR code or link below, then upload your receipt. Your order ships as soon as the payment is confirmed.",
    admin_payment_action:
      "The customer pays by Wise and uploads the receipt, which arrives by email and on the order in Admin. Check Wise for the amount and the order number as reference, mark the payment as captured in Medusa Admin, then create the fulfillment.",
  }
}
