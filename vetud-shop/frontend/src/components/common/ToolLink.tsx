"use client"

import Box from "@mui/material/Box"
import Typography from "@mui/material/Typography"
import { useTranslations } from "next-intl"
import Icon from "@/components/brand/Icon"
import { kitTeaser } from "@/components/kit/kit-copy"
import { NAV_LABEL_KEYS, type TOOLS } from "@/components/layout/nav"
import { useStore } from "@/components/store/StoreProvider"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { brand } from "@/theme/tokens"
import { LocalizedNextLink } from "./links"

type ToolHref = (typeof TOOLS)[number]

const ICONS = { "/build-your-own-kit": "package", "/calculator": "calculator" } as const

type ToolLinkProps = {
  href: ToolHref
  /** Instead of the usual line under the name. */
  text?: string
  /** Picture above the words on phones, for two tools side by side. */
  tile?: boolean
  onClick?: () => void
}

/**
 * A card that opens one of the shop's tools, the same everywhere it's offered: the Products menu, the
 * phone menu, the shop page, product pages, and each tool's own page for the other one.
 */
export default function ToolLink({ href, text, tile, onClick }: ToolLinkProps) {
  const ct = useContentTranslator()
  const t = useTranslations("Common")
  const { kitTiers } = useStore()
  const line = text ?? (href === "/calculator" ? ct("Syringe units for a vial or pen") : kitTeaser(ct, kitTiers))
  const row = <T,>(value: T, stacked: T) => (tile ? { xs: stacked, sm: value } : value)
  return (
    <Box
      component={LocalizedNextLink}
      href={href}
      onClick={onClick}
      sx={{
        display: "flex",
        flexDirection: row("row", "column"),
        alignItems: row("center", "flex-start"),
        gap: row(1.5, 1),
        height: "100%",
        minWidth: 0,
        p: 1.25,
        border: "1px solid",
        borderColor: "divider",
        borderRadius: "12px",
        bgcolor: "brand.mintWash",
        color: "text.primary",
        textDecoration: "none",
        transition: "border-color .15s",
        "&:hover, &:focus-visible": { borderColor: "brand.blue" },
      }}
    >
      <Box
        aria-hidden
        sx={{
          display: "grid",
          placeItems: "center",
          width: 42,
          height: 42,
          flexShrink: 0,
          borderRadius: "10px",
          bgcolor: brand.white,
          color: "brand.blue",
        }}
      >
        <Icon name={ICONS[href]} sx={{ fontSize: 24 }} />
      </Box>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography component="span" sx={{ display: "block", fontWeight: 650, fontSize: 14, lineHeight: 1.35 }}>
          {t(NAV_LABEL_KEYS[href])}
        </Typography>
        <Typography
          component="span"
          sx={{
            display: "block",
            mt: 0.25,
            fontSize: 12.5,
            lineHeight: 1.4,
            color: "text.secondary",
            textWrap: "balance",
          }}
        >
          {line}
        </Typography>
      </Box>
      <Icon
        name="arrowRight"
        sx={{ display: row("block", "none"), flexShrink: 0, fontSize: 18, color: "brand.blue" }}
      />
    </Box>
  )
}
