"use client"

import Box from "@mui/material/Box"
import Button from "@mui/material/Button"
import Dialog from "@mui/material/Dialog"
import IconButton from "@mui/material/IconButton"
import Image from "next/image"
import { useEffect, useId, useRef, useState } from "react"
import { useContentTranslator } from "@/i18n/use-content-translator"
import { brand } from "@/theme/tokens"
import Icon from "../brand/Icon"
import { BOOK } from "./book"

export default function BookCoverZoom() {
  const ct = useContentTranslator()
  const [open, setOpen] = useState(false)
  const [zoomed, setZoomed] = useState(false)
  const viewport = useRef<HTMLDivElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const point = useRef({ x: 0.5, y: 0.5 })
  const titleId = useId()
  const zoomLabel = zoomed ? ct("Fit to screen") : ct("Zoom in")

  // Center the chosen detail after the enlarged photograph has been laid out.
  useEffect(() => {
    const view = viewport.current
    const cover = image.current
    if (!open || !zoomed || !view || !cover) return
    const observer = new ResizeObserver(() => {
      if (cover.clientWidth !== BOOK.scene.width) return
      view.scrollLeft = point.current.x * view.scrollWidth - view.clientWidth / 2
      view.scrollTop = point.current.y * view.scrollHeight - view.clientHeight / 2
      observer.disconnect()
    })
    observer.observe(cover)
    return () => observer.disconnect()
  }, [open, zoomed])

  return (
    <>
      <Box
        component="button"
        type="button"
        aria-label={ct("Enlarge book cover")}
        title={ct("Enlarge book cover")}
        aria-haspopup="dialog"
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true })
          setZoomed(false)
          setOpen(true)
        }}
        sx={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          p: 0,
          border: 0,
          background: "transparent",
          cursor: "zoom-in",
          "&:focus-visible": {
            outline: `3px solid ${brand.white}`,
            outlineOffset: "-6px",
            boxShadow: `inset 0 0 0 7px ${brand.navyDeep}`,
          },
          "&:hover > span, &:focus-visible > span": { bgcolor: "brand.white" },
        }}
      >
        <Box
          component="span"
          sx={{
            position: "absolute",
            top: 10,
            right: 10,
            display: "grid",
            placeItems: "center",
            width: 36,
            height: 36,
            borderRadius: "50%",
            bgcolor: "brand.whiteA94",
            color: "brand.navyDeep",
            boxShadow: `0 2px 8px ${brand.blackA22}`,
          }}
        >
          <Icon name="zoomIn" sx={{ fontSize: 21 }} />
        </Box>
      </Box>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        aria-labelledby={titleId}
        maxWidth={false}
        slotProps={{
          backdrop: { sx: { bgcolor: brand.inkA82 } },
          paper: {
            sx: {
              "--frame-ratio": BOOK.scene.width / BOOK.scene.height,
              "--gutter": "clamp(10px, 2.5vmin, 28px)",
              "--toolbar": "64px",
              "@media (orientation: portrait) and (max-width: 899px)": { "--frame-ratio": 0.82 },
              m: 0,
              width:
                "min(1200px, calc(100vw - 2 * var(--gutter)), calc((100dvh - 2 * var(--gutter) - var(--toolbar)) * var(--frame-ratio)))",
              maxWidth: "none",
              maxHeight: "calc(100dvh - 2 * var(--gutter))",
              overflow: "hidden",
              borderRadius: "16px",
              bgcolor: "brand.teal850",
              color: "brand.white",
            },
          },
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1,
            pl: { xs: 1.75, sm: 2.5 },
            pr: 1,
            minHeight: "var(--toolbar)",
            flexShrink: 0,
            borderBottom: `1px solid ${brand.whiteA16}`,
          }}
        >
          <Box
            component="h2"
            id={titleId}
            sx={{
              m: 0,
              flex: 1,
              minWidth: 0,
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: { xs: 17, sm: 24 },
              fontWeight: 400,
              lineHeight: 1.15,
            }}
          >
            {BOOK.title}
          </Box>
          <Button
            onClick={() => {
              point.current = { x: 0.5, y: 0.5 }
              setZoomed(!zoomed)
            }}
            startIcon={<Icon name={zoomed ? "minus" : "zoomIn"} />}
            sx={{
              minHeight: 44,
              flexShrink: 0,
              px: { xs: 1.25, sm: 2 },
              borderRadius: "999px",
              color: "inherit",
              bgcolor: "brand.whiteA13",
              "&:hover": { bgcolor: "brand.whiteA33" },
            }}
          >
            {zoomLabel}
          </Button>
          <IconButton
            autoFocus
            aria-label={ct("Close")}
            onClick={() => setOpen(false)}
            sx={{ color: "inherit", width: 44, height: 44 }}
          >
            <Icon name="close" />
          </IconButton>
        </Box>
        <Box sx={{ position: "relative", width: "100%", minHeight: 0, aspectRatio: "var(--frame-ratio)" }}>
          <Box ref={viewport} sx={{ position: "absolute", inset: 0, overflow: "auto", overscrollBehavior: "contain" }}>
            <Box
              component="button"
              type="button"
              aria-label={zoomLabel}
              onClick={(event) => {
                if (!zoomed) {
                  // Portrait framing crops the sides. Map the tap back to the full photograph.
                  const rect = event.currentTarget.getBoundingClientRect()
                  const scale = Math.max(rect.width / BOOK.scene.width, rect.height / BOOK.scene.height)
                  point.current = event.detail
                    ? {
                        x: 0.5 + (event.clientX - rect.left - rect.width / 2) / (scale * BOOK.scene.width),
                        y: 0.5 + (event.clientY - rect.top - rect.height / 2) / (scale * BOOK.scene.height),
                      }
                    : { x: 0.5, y: 0.5 }
                }
                setZoomed(!zoomed)
              }}
              style={{
                width: zoomed ? BOOK.scene.width : "100%",
                height: zoomed ? BOOK.scene.height : "100%",
                cursor: zoomed ? "zoom-out" : "zoom-in",
              }}
              sx={{
                display: "block",
                border: 0,
                p: 0,
                background: "transparent",
                "&:focus-visible": { outline: `3px solid ${brand.white}`, outlineOffset: "-4px" },
              }}
            >
              <Image
                ref={image}
                src={BOOK.scene.detail}
                alt={BOOK.title}
                width={BOOK.scene.width}
                height={BOOK.scene.height}
                unoptimized
                loading="eager"
                style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }}
              />
            </Box>
          </Box>
        </Box>
      </Dialog>
    </>
  )
}
