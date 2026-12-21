"use client"

import Box from "@mui/material/Box"
import IconButton from "@mui/material/IconButton"
import { alpha } from "@mui/material/styles"
import { useTranslations } from "next-intl"
import { useEffect, useRef, useState } from "react"
import Icon from "@/components/brand/Icon"
import { brand } from "@/theme/tokens"

const VIDEO = {
  wide: "/videos/factory-hero.mp4",
  narrow: "/videos/factory-hero-640.mp4",
  poster: "/videos/factory-hero.webp",
}

/**
 * The factory film behind the homepage hero (owner, 2026-12-21): muted, looping and decorative, with
 * a pale veil over it so the text and the product cards stay easy to read. It starts once the page is
 * interactive, only plays while the hero is on screen, stays on its poster for visitors who prefer
 * reduced motion or save data, and always has a pause button.
 */
export default function FactoryVideo() {
  const act = useTranslations("Actions")
  const video = useRef<HTMLVideoElement>(null)
  const paused = useRef(false)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const element = video.current
    if (!element) return
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
    if (saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    element.muted = true
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !paused.current) element.play().catch(() => {})
      else element.pause()
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const toggle = () => {
    const element = video.current
    if (!element) return
    paused.current = !element.paused
    if (element.paused) element.play().catch(() => {})
    else element.pause()
  }

  return (
    <>
      <Box
        component="video"
        ref={video}
        muted
        loop
        playsInline
        preload="none"
        poster={VIDEO.poster}
        aria-hidden
        tabIndex={-1}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        sx={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          maxWidth: "none",
          objectFit: "cover",
          pointerEvents: "none",
        }}
      >
        <source src={VIDEO.narrow} type="video/mp4" media="(max-width: 899px)" />
        <source src={VIDEO.wide} type="video/mp4" />
      </Box>
      {/* Phones: the cards come first and the text under them, so the veil thickens towards the bottom.
          Wider screens: the text is on the left, so it is thickest there and lets the film show on the right. */}
      <Box
        aria-hidden
        sx={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          background: {
            xs: `linear-gradient(180deg, ${alpha(brand.mintWash, 0.72)} 0%, ${alpha(brand.mintWash, 0.8)} 40%, ${alpha(brand.mintWash, 0.94)} 58%)`,
            md: `linear-gradient(90deg, ${alpha(brand.mintWash, 0.95)} 0%, ${alpha(brand.mintWash, 0.9)} 36%, ${alpha(brand.mintWash, 0.62)} 62%, ${alpha(brand.mintWash, 0.5)} 100%)`,
          },
        }}
      />
      <IconButton
        onClick={toggle}
        aria-label={playing ? act("pauseVideo") : act("playVideo")}
        sx={{
          position: "absolute",
          zIndex: 2,
          // Bottom left: the WhatsApp button is pinned to the bottom right of the window.
          left: { xs: 12, md: 20 },
          bottom: { xs: 12, md: 20 },
          width: 36,
          height: 36,
          color: "brand.navy",
          bgcolor: brand.whiteA82,
          border: "1px solid",
          borderColor: "divider",
          "&:hover": { bgcolor: brand.white },
        }}
      >
        <Icon name={playing ? "pause" : "play"} sx={{ fontSize: 16 }} />
      </IconButton>
    </>
  )
}
