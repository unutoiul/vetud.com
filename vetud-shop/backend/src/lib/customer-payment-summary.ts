export type CustomerPaymentReview = "requires_review" | "canceled"
export type CustomerPaymentSummary = {
  method: "manual" | "online" | "unknown"
  review?: CustomerPaymentReview
  checkout_url?: string
}
export type CustomerPaymentReference = { id: string; provider_id: string }

/**
 * Public display hints only: Wise ("manual") or an online checkout (Cash App, MakePay). Never return
 * gateway data, signatures or metadata.
 */
export function customerPaymentSummary(references: CustomerPaymentReference[]): CustomerPaymentSummary {
  return {
    method: !references.length
      ? "unknown"
      : references.every((payment) => payment.provider_id === "pp_system_default")
        ? "manual"
        : "online",
  }
}
