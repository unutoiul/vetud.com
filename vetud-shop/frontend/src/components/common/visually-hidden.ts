/**
 * Text that only screen readers read.
 *
 * The sizes are written as "1px" on purpose: in MUI's `sx`, a bare `1` means 100%, not one pixel.
 * `width: 1` once made these boxes as wide as the whole page and gave the shop a sideways scroll.
 */
export const visuallyHidden = {
  position: "absolute",
  width: "1px",
  height: "1px",
  m: "-1px",
  p: 0,
  border: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  clipPath: "inset(50%)",
  whiteSpace: "nowrap",
} as const
