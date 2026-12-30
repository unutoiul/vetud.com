"use client"

import Checkbox from "@mui/material/Checkbox"
import FormControlLabel from "@mui/material/FormControlLabel"
import type { SxProps, Theme } from "@mui/material/styles"
import { useState, useSyncExternalStore } from "react"
import { useContentTranslator } from "@/i18n/use-content-translator"

/** The time zones of the United States. Canada's and Mexico's have their own names. */
const US_ZONES =
  /^(US\/.+|Pacific\/Honolulu|America\/(New_York|Detroit|Chicago|Menominee|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak|Indianapolis|Louisville|Indiana\/.+|Kentucky\/.+|North_Dakota\/.+))$/

function inUnitedStates() {
  try {
    return US_ZONES.test(Intl.DateTimeFormat().resolvedOptions().timeZone ?? "")
  } catch {
    return false
  }
}

const never = () => () => {}

/**
 * Whether to email this visitor about the shop's peptides (owner request 2026-12-30). US law lets the box
 * start ticked; Europe, the UK, Canada and most other places need people to tick it themselves.
 */
export function useShopEmailChoice() {
  const startsTicked = useSyncExternalStore(never, inUnitedStates, () => false)
  const [choice, setChoice] = useState<boolean | null>(null)
  return [choice ?? startsTicked, setChoice] as const
}

/** The optional box under the pop-up's email field. The book's own page doesn't have it: ads lead there. */
export default function ShopEmailChoice({
  checked,
  onChange,
  disabled,
  dark = false,
  sx,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  /** On the navy pop-up. */
  dark?: boolean
  sx?: SxProps<Theme>
}) {
  const ct = useContentTranslator()
  return (
    <FormControlLabel
      disabled={disabled}
      control={
        <Checkbox
          name="shop_email"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          sx={dark ? { color: "brand.onNavyMuted", "&.Mui-checked": { color: "brand.cyan" } } : undefined}
        />
      }
      label={ct("Also email me about the peptides at vetudpeptides.com. Unsubscribe anytime.")}
      sx={[
        {
          mr: 0,
          minHeight: 44,
          "& .MuiFormControlLabel-label": {
            fontSize: 13,
            lineHeight: 1.45,
            color: dark ? "brand.onNavyMuted" : "text.secondary",
          },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    />
  )
}
