"use client"

import { TagFilled } from "@ant-design/icons"
import { OFFER } from "@/config/site"
import { colors, fonts } from "@/theme/tokens"
import { format } from "@/i18n/format"
import { useMessages } from "./MessagesProvider"

/** The offer strip above the header: night navy, with the numbers in lime. */
export default function PromoBar() {
  const m = useMessages()
  if (!OFFER.salePercent) return null
  return (
    <div
      style={{
        position: "relative",
        zIndex: 101,
        background: colors.night,
        color: colors.onNavy,
        fontSize: 14,
        textAlign: "center",
        padding: "10px 16px",
        lineHeight: 1.4,
        borderBottom: `1px solid ${colors.onNavyLine}`,
      }}
    >
      <TagFilled style={{ color: colors.green, marginRight: 8 }} />
      <span style={{ fontFamily: fonts.display, fontSize: 15, letterSpacing: "0.02em" }}>
        {m.offer.saleLabel}:{" "}
        <strong style={{ color: colors.limeLight, fontWeight: 700 }}>
          {format(m.promoBar.sale, { percent: OFFER.salePercent })}
        </strong>
      </span>
    </div>
  )
}
