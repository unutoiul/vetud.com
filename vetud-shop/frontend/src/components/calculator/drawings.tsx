import Box from "@mui/material/Box"
import { useId } from "react"
import { CONTAINER_ML } from "@/lib/peptide-calculator"
import { brand, fonts, motion } from "@/theme/tokens"

/** One millilitre is the same height in the vial and in the pen, so the two pictures compare. */
const ML = 56
const FULL = CONTAINER_ML * ML
const MARKS = Array.from({ length: CONTAINER_ML }, (_, index) => index + 1)

const move = {
  transition: `transform .45s ${motion}`,
  "@media (prefers-reduced-motion: reduce)": { transition: "none" },
}
const number = { fontFamily: fonts.sans, fontWeight: 700, fontVariantNumeric: "tabular-nums" }

function Metal({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" x2="1">
      <stop offset="0" stopColor={brand.slate300} />
      <stop offset=".22" stopColor={brand.slate75} />
      <stop offset=".5" stopColor={brand.slate200} />
      <stop offset=".78" stopColor={brand.slate50} />
      <stop offset="1" stopColor={brand.slate300} />
    </linearGradient>
  )
}

function Liquid({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" x2="1">
      <stop offset="0" stopColor={brand.cyan} />
      <stop offset=".3" stopColor={brand.tealBright} />
      <stop offset="1" stopColor={brand.cyan} />
    </linearGradient>
  )
}

const figure = { display: "block", width: "100%", height: "100%" } as const

/** The small glass vial: the water stands at its real level, with a line for every millilitre. */
export function VialDrawing({ waterMl, text, label }: { waterMl: number; text: string; label: string }) {
  const id = useId()
  const bottom = 316
  return (
    <Box component="svg" viewBox="0 0 260 332" role="img" aria-label={label} sx={figure}>
      <defs>
        <Metal id={`${id}m`} />
        <Liquid id={`${id}l`} />
        <clipPath id={`${id}c`}>
          <path d="M83 99 Q83 106 74 111 Q47 122 47 140V304Q47 316 59 316H181Q193 316 193 304V140Q193 122 166 111Q157 106 157 99Z" />
        </clipPath>
      </defs>
      <ellipse cx="120" cy="323" rx="92" ry="6" fill={brand.navyA06} />

      {/* Glass */}
      <path
        d="M76 68V98Q76 103 68 107Q40 119 40 140V306Q40 322 56 322H184Q200 322 200 306V140Q200 119 172 107Q164 103 164 98V68Z"
        fill={brand.slate25_2}
        stroke={brand.slate250}
        strokeWidth="2"
      />
      <g clipPath={`url(#${id}c)`}>
        <Box component="g" sx={{ ...move, transform: `translateY(${(CONTAINER_ML - waterMl) * ML}px)` }}>
          <rect x="40" y={bottom - FULL} width="160" height={FULL} fill={`url(#${id}l)`} />
          <ellipse cx="120" cy={bottom - FULL} rx="74" ry="6" fill={brand.mint} />
        </Box>
      </g>
      <path d="M54 146V300" stroke={brand.whiteA72} strokeWidth="5" strokeLinecap="round" />

      {/* Stopper, crimp and cap */}
      <path d="M86 68H154V88Q154 92 150 92H90Q86 92 86 88Z" fill={brand.slate650} />
      <rect x="54" y="36" width="132" height="34" rx="4" fill={`url(#${id}m)`} />
      <rect x="48" y="6" width="144" height="34" rx="9" fill={brand.blue} />
      <rect x="58" y="11" width="124" height="6" rx="3" fill={brand.whiteA33} />

      {/* Label */}
      <rect x="68" y="196" width="104" height="66" rx="5" fill={brand.whiteA94} />
      <text
        x="120"
        y="217"
        textAnchor="middle"
        fill={brand.blue}
        style={{ fontFamily: fonts.sans, fontWeight: 600, fontSize: 11, letterSpacing: ".28em" }}
      >
        VETUD
      </text>
      <text x="120" y="247" textAnchor="middle" fill={brand.navy} style={{ ...number, fontSize: 23 }}>
        {text}
      </text>

      {MARKS.map((mark) => (
        <g key={mark}>
          <path d={`M180 ${bottom - mark * ML}H200`} stroke={brand.navySoft} strokeWidth="2" />
          <text x="208" y={bottom - mark * ML + 6} fill={brand.navySoft} style={{ ...number, fontSize: 16 }}>
            {mark} ml
          </text>
        </g>
      ))}
    </Box>
  )
}

/**
 * The reusable pen with its cartridge showing: the rubber stopper sits where the liquid ends, and the
 * window shows the number to dial.
 */
export function PenDrawing({ waterMl, dial, label }: { waterMl: number; dial: string; label: string }) {
  const id = useId()
  const top = 46
  return (
    <Box component="svg" viewBox="0 0 260 420" role="img" aria-label={label} sx={figure}>
      <defs>
        <Metal id={`${id}m`} />
        <Liquid id={`${id}l`} />
        <clipPath id={`${id}c`}>
          <rect x="101" y="42" width="58" height="192" rx="8" />
        </clipPath>
      </defs>
      <ellipse cx="130" cy="412" rx="54" ry="5" fill={brand.navyA06} />

      {/* Cartridge tip and clear holder */}
      <rect x="114" y="22" width="32" height="14" fill={brand.slate125} />
      <rect x="108" y="4" width="44" height="20" rx="4" fill={`url(#${id}m)`} />
      <rect
        x="92"
        y="34"
        width="76"
        height="206"
        rx="11"
        fill={brand.slate25_2}
        stroke={brand.slate250}
        strokeWidth="2"
      />
      <g clipPath={`url(#${id}c)`}>
        <rect x="101" y="42" width="58" height="192" fill={brand.white} />
        <Box component="g" sx={{ ...move, transform: `translateY(${(waterMl - CONTAINER_ML) * ML}px)` }}>
          <rect x="101" y={top - FULL} width="58" height={FULL * 2} fill={`url(#${id}l)`} />
          <rect x="101" y={top + FULL} width="58" height="20" rx="3" fill={brand.slate650} />
          <path d={`M101 ${top + FULL + 7}h58m-58 7h58`} stroke={brand.slate400} strokeWidth="1.5" />
        </Box>
      </g>
      <path d="M108 52V226" stroke={brand.whiteA72} strokeWidth="4" strokeLinecap="round" />
      {MARKS.map((mark) => (
        <g key={mark}>
          <path d={`M92 ${top + mark * ML}h16`} stroke={brand.navySoft} strokeWidth="2" />
          <text
            x="84"
            y={top + mark * ML + 6}
            textAnchor="end"
            fill={brand.navySoft}
            style={{ ...number, fontSize: 18 }}
          >
            {mark} ml
          </text>
        </g>
      ))}

      {/* Pen body, dose window and dial */}
      <rect x="88" y="236" width="84" height="13" rx="3" fill={brand.blue} />
      <rect x="88" y="249" width="84" height="122" rx="5" fill={`url(#${id}m)`} />
      <text
        x="132"
        y="280"
        textAnchor="middle"
        fill={brand.navy}
        style={{ fontFamily: fonts.sans, fontWeight: 600, fontSize: 12, letterSpacing: ".24em" }}
      >
        VETUD
      </text>
      <rect x="98" y="300" width="64" height="44" rx="8" fill={brand.white} stroke={brand.blue} strokeWidth="3" />
      <text x="130" y="331" textAnchor="middle" fill={brand.navy} style={{ ...number, fontSize: 26 }}>
        {dial}
      </text>
      <rect x="91" y="371" width="78" height="36" rx="7" fill={brand.navyDeep} />
      <path d="M104 377v24m13-24v24m13-24v24m13-24v24m13-24v24" stroke={brand.navySoft} strokeWidth="2.5" />
    </Box>
  )
}

/** A full 1 ml U-100 syringe, small: drawn once for every one it takes. */
export function MiniSyringe() {
  return (
    <Box component="svg" viewBox="0 0 168 30" aria-hidden sx={{ display: "block", width: "100%", height: "auto" }}>
      <path d="M0 15H20" stroke={brand.slate400} strokeWidth="1.8" strokeLinecap="round" />
      <rect x="18" y="10" width="9" height="10" rx="2" fill={brand.orange600} />
      <rect
        x="27"
        y="4"
        width="104"
        height="22"
        rx="4"
        fill={brand.tealBright}
        stroke={brand.slate400}
        strokeWidth="1.5"
      />
      <path
        d={Array.from({ length: 9 }, (_, index) => `M${37 + index * 10} 26v${index % 5 === 4 ? -11 : -7}`).join("")}
        stroke={brand.navy}
        strokeWidth="1.3"
      />
      <rect x="126" y="5" width="6" height="20" rx="1.5" fill={brand.navy} />
      <rect x="131" y="0" width="4" height="30" rx="2" fill={brand.slate300} />
      <rect x="135" y="12" width="24" height="6" fill={brand.slate125} />
      <rect x="159" y="5" width="5" height="20" rx="2" fill={brand.slate300} />
    </Box>
  )
}
