/** Amboss invoices are Bitcoin over Lightning, which Cash App pays, so its row shows the Cash App mark.
 * Decorative: the row's title already names Cash App. */
export function CashAppLogo({ size = 22 }: { size?: number }) {
  return (
    // A plain <img>: a 1 KB SVG gains nothing from next/image.
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/payments/cashapp-logo.svg" alt="" width={size} height={size} style={{ display: "block" }} />
  )
}
