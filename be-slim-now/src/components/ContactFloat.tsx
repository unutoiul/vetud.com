"use client"

import { ConfigProvider, FloatButton } from "antd"
import { contactLinks } from "@/config/site"
import { colors } from "@/theme/tokens"
import { WhatsAppLogo } from "./icons/ContactIcon"
import { useMessages } from "./MessagesProvider"

/** WhatsApp's green for the chat button; Ant Design works out the hover and pressed shades. */
const WHATSAPP_THEME = { token: { colorPrimary: colors.whatsapp } }

/**
 * One WhatsApp button in the corner of every screen (owner, 2026-12-08: "only an easy icon to text me
 * on WhatsApp"): a tap opens the chat, the greeting already typed. Telegram and email stay in the FAQ
 * and the order window. Without a WhatsApp number (CONTACTS in config/site) only "back to top" shows.
 */
export default function ContactFloat() {
  const whatsapp = contactLinks().find((link) => link.key === "whatsapp")
  const m = useMessages()
  return (
    <>
      {whatsapp ? (
        <ConfigProvider theme={WHATSAPP_THEME}>
          <FloatButton
            type="primary"
            href={whatsapp.href}
            target="_blank"
            tooltip={m.contact.apps.whatsapp}
            aria-label={`${m.contact.messageUs}: ${m.contact.apps.whatsapp}`}
            icon={<WhatsAppLogo style={{ fontSize: 24 }} />}
            style={{ insetInlineEnd: 20, insetBlockEnd: 20 }}
          />
        </ConfigProvider>
      ) : null}
      <FloatButton.BackTop
        style={{ insetInlineEnd: whatsapp ? 76 : 20, insetBlockEnd: 20, color: colors.navy }}
        visibilityHeight={900}
      />
    </>
  )
}
