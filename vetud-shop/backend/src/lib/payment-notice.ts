import { BLUESNAP_PROVIDER_ID } from "./bluesnap-config"
import { NMI_PROVIDER_ID } from "./nmi-config"
import { isPaygate } from "./paygate-config"

type Collection = {
  payments?:
    | ({ provider_id?: string; data?: Record<string, unknown> | null; captured_at?: string | Date | null } | null)[]
    | null
  payment_sessions?: ({ provider_id?: string } | null)[] | null
}

export function paymentNotice(collections?: (Collection | null)[] | null) {
  const payments =
    collections?.flatMap((collection) => collection?.payments ?? []).filter((payment) => payment !== null) ?? []
  const nmi = payments.find((payment) => payment.provider_id === NMI_PROVIDER_ID)
  if (
    collections?.some((collection) =>
      collection?.payment_sessions?.some((session) => isPaygate(session?.provider_id)),
    ) ||
    payments.some((payment) => isPaygate(payment.provider_id))
  ) {
    return {
      manual_payment: false,
      payment_summary:
        "Complete your payment with PayGate. You can resume an unpaid checkout from your order history. If you have already paid, wait for verification before paying again. We ship after payment is verified.",
      admin_payment_action:
        "PayGate: wait for a verified full settlement before fulfillment. Short or mismatched payments require review. Do not manually capture an unverified payment.",
    }
  }
  if (nmi?.data?.payment_method === "ach") {
    return {
      manual_payment: false,
      payment_summary:
        "Your bank debit was submitted and is awaiting settlement. You do not need to make another transfer. We will hold your order until settlement is confirmed.",
      admin_payment_action:
        "NMI ACH: do not click Capture. Fulfillment is held until a verified settlement webhook arrives. A return or late return requires review.",
    }
  }
  if (nmi) {
    return {
      manual_payment: false,
      payment_summary: nmi.captured_at
        ? "Your card payment has been captured. No further payment is needed."
        : "Your card payment has been authorized. We will capture the payment when your order is ready to ship. No bank transfer is needed.",
      admin_payment_action:
        "NMI card: capture the full authorization in Medusa when ready to dispatch, then mark the shipment shipped. Do not request a bank transfer. Partial captures are not supported.",
    }
  }
  const bluesnap = payments.find((payment) => payment.provider_id === BLUESNAP_PROVIDER_ID)
  if (bluesnap) {
    return {
      manual_payment: false,
      payment_summary: bluesnap.captured_at
        ? "Your card payment is confirmed. No further payment is needed."
        : "Your card payment is authorized. We take the payment when your order is ready to ship. No bank transfer is needed.",
      admin_payment_action: bluesnap.captured_at
        ? "BlueSnap card: payment captured. Ship the order; refunds go back to the card from Medusa."
        : "BlueSnap card: capture the full authorization in Medusa when ready to dispatch (within 7 days, or the hold expires), then ship. Cancel the order to release the hold instead.",
    }
  }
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
