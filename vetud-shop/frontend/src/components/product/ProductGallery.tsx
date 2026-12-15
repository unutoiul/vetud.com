"use client"
import { useContentTranslator } from "@/i18n/use-content-translator"

import { translateAction } from "@/i18n/actions"
import { useTranslations } from "next-intl"

import Box from "@mui/material/Box"
import ButtonBase from "@mui/material/ButtonBase"
import Stack from "@mui/material/Stack"
import Typography from "@mui/material/Typography"
import Image from "next/image"
import { useRef, useState } from "react"
import { useProductSelection } from "./ProductSelection"
import { brand } from "@/theme/tokens"

type ProductGalleryProps = {
  title: string
  images: { url: string; alt?: string; label?: string; format?: string }[]
  aspectRatio: string
}

export default function ProductGallery({ title, images, aspectRatio }: ProductGalleryProps) {
  const ct = useContentTranslator()
  const act = useTranslations("Actions")
  const { format, version, source, setFormat } = useProductSelection()
  const [selected, setSelected] = useState(() =>
    Math.max(
      0,
      images.findIndex((image) => image.format && image.format === format),
    ),
  )
  // Choosing a format in the purchase panel (even the one already chosen) brings up that format's photo.
  const [shownVersion, setShownVersion] = useState(version)
  if (version !== shownVersion) {
    setShownVersion(version)
    const index = images.findIndex((image) => image.format && image.format === format)
    if (source === "panel" && index >= 0 && images[selected]?.format !== format) setSelected(index)
  }
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const active = images[selected] ?? images[0]
  if (!active) return null

  const photoLabel = (image: ProductGalleryProps["images"][number], index: number) =>
    image.alt ??
    (/[_-]closed/.test(image.url)
      ? `${title} closed packaging`
      : /[_-]open/.test(image.url)
        ? `${title} open packaging`
        : `${title} product photo ${index + 1}`)
  const viewLabel = ({ url, label }: ProductGalleryProps["images"][number], index: number) =>
    label ??
    (/[_-]closed/.test(url)
      ? "Closed box"
      : /[_-]open/.test(url)
        ? "Open kit"
        : index === 0
          ? "Front view"
          : "Alternate view")
  // Showing a photo of a format (thumbnail, arrows or swipe) selects that format in the purchase panel; the
  // gallery stays on this photo (a second photo of the same format doesn't jump back to the first).
  const show = (index: number) => {
    setSelected(index)
    const photoFormat = images[index]?.format
    if (photoFormat && photoFormat !== format) setFormat(photoFormat, "gallery")
  }
  const advance = (direction: number) => show((selected + direction + images.length) % images.length)

  return (
    <Box
      role="group"
      aria-label={act("productGallery", { product: title })}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault()
          advance(event.key === "ArrowRight" ? 1 : -1)
        }
      }}
    >
      <Box
        onTouchStart={(event) => {
          const touch = event.touches[0]
          touchStart.current = { x: touch.clientX, y: touch.clientY }
        }}
        onTouchCancel={() => {
          touchStart.current = null
        }}
        onTouchEnd={(event) => {
          if (!touchStart.current) return
          const dx = event.changedTouches[0].clientX - touchStart.current.x
          const dy = event.changedTouches[0].clientY - touchStart.current.y
          touchStart.current = null
          if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) advance(dx < 0 ? 1 : -1)
        }}
        sx={{
          position: "relative",
          aspectRatio,
          maxHeight: { sm: 600 },
          bgcolor: brand.white,
          overflow: "hidden",
          touchAction: "pan-y",
        }}
      >
        <Box sx={{ position: "absolute", inset: { xs: "4%", sm: "5%" } }}>
          <Image
            key={active.url}
            src={active.url}
            alt={ct(photoLabel(active, selected))}
            fill
            sizes="(max-width: 600px) 90vw, (max-width: 900px) 85vw, 45vw"
            style={{ objectFit: "contain" }}
            preload={selected === 0}
          />
        </Box>
        {images.length > 1 ? (
          <Typography
            aria-live="polite"
            sx={{
              position: "absolute",
              right: 12,
              bottom: 12,
              px: 1.2,
              py: 0.4,
              borderRadius: 10,
              bgcolor: brand.whiteA87,
              color: "text.secondary",
              fontSize: 11,
            }}
          >
            {ct(selected + 1)} / {ct(images.length)}
          </Typography>
        ) : null}
      </Box>

      {images.length > 1 ? (
        <Stack
          direction="row"
          spacing={1.25}
          sx={{ p: 1.5, bgcolor: brand.white, borderTop: "1px solid", borderColor: "divider", overflowX: "auto" }}
        >
          {images.map((image, index) => (
            <ButtonBase
              key={image.url}
              onClick={() => show(index)}
              aria-label={act("photoView", { photo: translateAction(act, viewLabel(image, index)) })}
              aria-pressed={index === selected}
              sx={{
                width: { xs: 88, sm: 104 },
                p: 0.75,
                display: "flex",
                flexDirection: "column",
                gap: 0.5,
                flexShrink: 0,
                borderRadius: 1.5,
                border: "2px solid",
                borderColor: index === selected ? "primary.main" : "divider",
                bgcolor: brand.white,
                "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main", outlineOffset: 3 },
              }}
            >
              <Box sx={{ position: "relative", width: "100%", aspectRatio: "4 / 3" }}>
                <Image src={image.url} alt="" fill loading="lazy" sizes="100px" style={{ objectFit: "contain" }} />
              </Box>
              <Typography
                component="span"
                sx={{
                  maxWidth: "100%",
                  overflowWrap: "anywhere",
                  fontSize: 10,
                  color: index === selected ? "primary.main" : "text.secondary",
                  lineHeight: 1.5,
                }}
              >
                {translateAction(act, viewLabel(image, index))}
              </Typography>
            </ButtonBase>
          ))}
        </Stack>
      ) : null}
    </Box>
  )
}
