"use client"

import Icon, { MailOutlined, TelegramFilled, WhatsAppOutlined } from "@ant-design/icons"
import type { CSSProperties } from "react"
import type { ContactKey } from "@/config/site"
import { colors } from "@/theme/tokens"

/** LINE's speech bubble. Ant Design has no LINE icon. */
function LineSvg() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden>
      <path d="M12 2.5C6.2 2.5 1.5 6.3 1.5 11c0 4.2 3.7 7.7 8.8 8.4.3.1.8.2.9.5.1.3.1.7 0 1l-.1.9c0 .3-.2 1 .9.6 1.1-.5 5.9-3.5 8.1-6 1.5-1.6 2.3-3.3 2.3-5.4 0-4.7-4.7-8.5-10.4-8.5Z" />
      <text
        x="12"
        y="13.4"
        textAnchor="middle"
        fontSize="5.4"
        fontWeight="800"
        fontFamily="Arial, Helvetica, sans-serif"
        letterSpacing="0.2"
        fill={colors.white}
      >
        LINE
      </text>
    </svg>
  )
}

/** WhatsApp's solid logo (Simple Icons, CC0): easier to recognise at a glance than the outline. */
function WhatsAppSvg() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
    </svg>
  )
}

/** The solid WhatsApp logo as an Ant Design icon, for the corner button. */
export function WhatsAppLogo({ style }: { style?: CSSProperties }) {
  return <Icon component={WhatsAppSvg} style={style} />
}

export const CONTACT_COLORS: Record<ContactKey, string> = {
  telegram: colors.telegram,
  whatsapp: colors.whatsapp,
  line: colors.line_app,
  email: colors.navy,
}

export function ContactIcon({ kind, style }: { kind: ContactKey; style?: CSSProperties }) {
  switch (kind) {
    case "telegram":
      return <TelegramFilled style={style} />
    case "whatsapp":
      return <WhatsAppOutlined style={style} />
    case "line":
      return <Icon component={LineSvg} style={style} />
    default:
      return <MailOutlined style={style} />
  }
}
