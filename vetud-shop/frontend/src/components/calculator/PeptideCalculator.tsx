"use client"

import Box from "@mui/material/Box"
import Button from "@mui/material/Button"
import InputAdornment from "@mui/material/InputAdornment"
import TextField from "@mui/material/TextField"
import Typography from "@mui/material/Typography"
import { useState, type ReactNode } from "react"
import { useContentTranslator } from "@/i18n/use-content-translator"
import {
  AMOUNTS_MCG,
  CONTAINER_ML,
  formatAmount,
  formatMl,
  formatUnits,
  maxUnits,
  MCG_PER_MG,
  mcgPerMl,
  mcgPerUnit,
  measure,
  parseNumber,
  suggestWater,
  SYRINGE_UNITS,
  syringesToFill,
  toMcg,
  VIAL_SIZES_MG,
  WATER_ML,
  type AmountUnit,
  type Container,
} from "@/lib/peptide-calculator"
import { brand } from "@/theme/tokens"
import { MiniSyringe, PenDrawing, VialDrawing } from "./drawings"

const OTHER = "other"
type Option = { value: string; label: string; note?: string }

/** One question: its number, its label and the buttons that answer it. */
function Question({
  step,
  label,
  options,
  value,
  onPick,
  columns = 3,
  help,
  children,
}: {
  step: number
  label: string
  options: Option[]
  value: string
  onPick: (value: string) => void
  columns?: number
  help?: string
  children?: ReactNode
}) {
  const id = `calculator-step-${step}`
  return (
    <Box role="group" aria-labelledby={id}>
      <Typography id={id} component="h2" sx={{ fontSize: 15, fontWeight: 700, lineHeight: 1.4, mb: 1.25 }}>
        <Box component="span" sx={{ color: "brand.blue", mr: 1 }}>
          {step}
        </Box>
        {label}
      </Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 1 }}>
        {options.map((option) => (
          <Box
            key={option.value}
            component="button"
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onPick(option.value)}
            sx={{
              minHeight: option.note ? 60 : 48,
              px: 1,
              border: "1px solid",
              borderColor: "brand.lineStrong",
              borderRadius: "10px",
              bgcolor: "brand.white",
              color: "text.primary",
              font: "inherit",
              fontSize: 15,
              fontWeight: 600,
              lineHeight: 1.35,
              cursor: "pointer",
              transition: "background-color .15s, border-color .15s, color .15s",
              "&:hover": { borderColor: "brand.blue" },
              "&[aria-pressed=true]": { bgcolor: "brand.navy", borderColor: "brand.navy", color: "brand.white" },
            }}
          >
            {option.label}
            {option.note ? (
              <Box component="span" sx={{ display: "block", fontSize: 12.5, fontWeight: 500, opacity: 0.75 }}>
                {option.note}
              </Box>
            ) : null}
          </Box>
        ))}
      </Box>
      {children ? <Box sx={{ mt: 1.25 }}>{children}</Box> : null}
      {help ? (
        <Typography sx={{ mt: 1, fontSize: 13, lineHeight: 1.5, color: "text.secondary" }}>{help}</Typography>
      ) : null}
    </Box>
  )
}

/** The typed number behind "Other". */
function OtherField({
  label,
  value,
  unit,
  onType,
}: {
  label: string
  value: string
  unit: ReactNode
  onType: (value: string) => void
}) {
  const ct = useContentTranslator()
  const { problem } = parseNumber(value)
  return (
    <TextField
      autoFocus
      hiddenLabel
      value={value}
      onChange={(event) => onType(event.target.value)}
      error={!!problem}
      helperText={
        problem === "thousands"
          ? ct("Write it without the comma, so it can't be read as a decimal.")
          : problem === "invalid"
            ? ct("Numbers only, such as 2.5.")
            : undefined
      }
      autoComplete="off"
      slotProps={{
        htmlInput: { "aria-label": label, inputMode: "decimal", maxLength: 8, "data-clarity-mask": "True" },
        input: { endAdornment: <InputAdornment position="end">{unit}</InputAdornment> },
      }}
    />
  )
}

/** The unit of a typed amount, inside its field. */
function UnitSwitch({ value, onPick }: { value: AmountUnit; onPick: (unit: AmountUnit) => void }) {
  const ct = useContentTranslator()
  return (
    <Box role="group" aria-label={ct("Unit of the amount")} sx={{ display: "flex", gap: 0.5 }}>
      {(["mcg", "mg"] as const).map((unit) => (
        <Box
          key={unit}
          component="button"
          type="button"
          aria-pressed={unit === value}
          onClick={() => onPick(unit)}
          sx={{
            minWidth: 48,
            minHeight: 36,
            border: 0,
            borderRadius: "7px",
            bgcolor: "brand.mintLight",
            color: "text.primary",
            font: "inherit",
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
            "&[aria-pressed=true]": { bgcolor: "brand.navy", color: "brand.white" },
          }}
        >
          {unit}
        </Box>
      ))}
    </Box>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ px: { xs: 1, sm: 2 }, textAlign: "center", "& + &": { borderLeft: `1px solid ${brand.line}` } }}>
      <Typography component="dt" sx={{ fontSize: 12.5, lineHeight: 1.4, color: "text.secondary" }}>
        {label}
      </Typography>
      <Typography
        component="dd"
        sx={{ m: 0, mt: 0.25, fontSize: { xs: 15, sm: 17 }, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}
      >
        {value}
      </Typography>
    </Box>
  )
}

/**
 * The calculator: four taps, one answer. It opens on a common vial so the picture means something
 * straight away, and it never suggests an amount for a product.
 */
export default function PeptideCalculator() {
  const ct = useContentTranslator()
  const say = (text: string, ...values: (string | number)[]) =>
    ct.template(text, Object.fromEntries(values.map((value, index) => [`v${index}`, value])), {
      translateValues: false,
    })

  const [container, setContainer] = useState<Container>("vial")
  const [size, setSize] = useState("10")
  const [otherSize, setOtherSize] = useState("")
  const [waterMl, setWaterMl] = useState(2)
  const [amount, setAmount] = useState("500")
  const [otherAmount, setOtherAmount] = useState("")
  const [unit, setUnit] = useState<AmountUnit>("mcg")

  const pen = container === "pen"
  const mg = size === OTHER ? parseNumber(otherSize).value : Number(size)
  const typed = parseNumber(otherAmount).value
  const amountMcg = amount === OTHER ? typed && toMcg(typed, unit) : Number(amount)

  const mix = mg ? { mg, waterMl } : null
  const result = mix && amountMcg ? measure(mix, amountMcg, container) : null
  const short = result?.problem === "over-vial"
  const max = maxUnits(container)
  // More than one syringe or turn: "60 + 15", "2 × 60 + 30".
  const reading =
    !result || short
      ? null
      : result.problem === "over-max"
        ? [result.full > 1 ? `${result.full} × ${max}` : max, ...(result.rest ? [formatUnits(result.rest)] : [])].join(
            " + ",
          )
        : formatUnits(result.units)
  const betterWater = mix && amountMcg && result?.problem && !short ? suggestWater(mix, amountMcg, container) : null
  const syringes = syringesToFill(waterMl)
  const turns = result ? result.full + (result.rest ? 1 : 0) : 0
  // A pen clicks in whole units, so its window never shows a part of one.
  const dial = !result || short ? "0" : String(result.problem === "over-max" ? max : result.nearest.units)

  const pickContainer = (value: string) => {
    setContainer(value as Container)
    // A pen cartridge is normally filled to the top; a vial is usually mixed with 2 ml.
    setWaterMl(value === "pen" ? CONTAINER_ML : 2)
  }

  const headline = !result
    ? ct(mg ? "Pick an amount" : "Pick a vial size")
    : short
      ? ct(pen ? "Not enough in the pen" : "Not enough in the vial")
      : reading === "1"
        ? ct("1 unit")
        : say("{v0} units", reading!)

  const note =
    !result || !mix || !mg
      ? null
      : result.problem === "over-vial"
        ? say(pen ? "The whole cartridge holds {v0}." : "The whole vial holds {v0}.", formatAmount(mg * MCG_PER_MG))
        : result.problem === "over-max"
          ? pen
            ? say("Many pens stop at {v0} units, so dial and press {v1} times.", max, turns)
            : say("A syringe holds {v0} units, so this takes {v1} syringes.", max, turns)
          : result.problem === "too-small"
            ? ct("That's very little liquid, so it's hard to measure well.")
            : result.problem === "between"
              ? say(
                  pen
                    ? "The dial clicks in whole units: {v0} units gives {v1}."
                    : "The nearest whole unit is {v0}, which gives {v1}.",
                  formatUnits(result.nearest.units),
                  formatAmount(result.nearest.mcg),
                )
              : null

  const sizes: Option[] = [
    ...VIAL_SIZES_MG.map((value) => ({ value: String(value), label: `${value} mg` })),
    { value: OTHER, label: ct("Other") },
  ]
  const amounts: Option[] = [
    ...AMOUNTS_MCG.map((value) => ({ value: String(value), label: formatAmount(value) })),
    { value: OTHER, label: ct("Other") },
  ]
  const vialText = mg ? `${mg} mg` : "?"

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 5fr) minmax(0, 6fr)" },
        gridTemplateRows: { md: "auto 1fr" },
        border: "1px solid",
        borderColor: "divider",
        borderRadius: "16px",
        bgcolor: "brand.white",
      }}
    >
      <Box
        sx={{
          gridRow: { md: "1 / span 2" },
          display: "grid",
          alignContent: "start",
          gap: { xs: 3, md: 3.5 },
          p: { xs: 2.5, sm: 3.5 },
          borderRight: { md: `1px solid ${brand.line}` },
        }}
      >
        <Question
          step={1}
          label={ct("What are you filling?")}
          columns={2}
          value={container}
          onPick={pickContainer}
          options={[
            { value: "vial", label: ct("Vial"), note: ct("Standard 3 ml") },
            { value: "pen", label: ct("Pen"), note: ct("3 ml cartridge") },
          ]}
          help={
            pen ? ct("For an empty cartridge. VETUD dual-chamber vials already have their water inside.") : undefined
          }
        />
        <Question step={2} label={ct("Peptide, as on the label")} value={size} onPick={setSize} options={sizes}>
          {size === OTHER ? (
            <OtherField label={ct("Peptide in milligrams")} value={otherSize} onType={setOtherSize} unit="mg" />
          ) : null}
        </Question>
        <Question
          step={3}
          label={ct("BAC water")}
          value={String(waterMl)}
          onPick={(value) => setWaterMl(Number(value))}
          options={WATER_ML.map((value) => ({ value: String(value), label: `${value} ml` }))}
        />
        <Question
          step={4}
          label={ct("How much peptide each time")}
          value={amount}
          onPick={setAmount}
          options={amounts}
          help={ct(
            pen
              ? "The amount you want in one press of the pen, from your own protocol. We don't suggest one."
              : "The amount you want in one draw of the syringe, from your own protocol. We don't suggest one.",
          )}
        >
          {amount === OTHER ? (
            <OtherField
              label={ct("How much peptide each time")}
              value={otherAmount}
              onType={setOtherAmount}
              unit={<UnitSwitch value={unit} onPick={setUnit} />}
            />
          ) : null}
        </Question>
      </Box>

      {/* On phones the answer stays at the bottom of the screen while the questions are being answered. */}
      <Box
        id="calculator-answer"
        role="status"
        sx={{
          position: { xs: "sticky", md: "static" },
          bottom: 0,
          zIndex: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          pl: { xs: 2.5, sm: 3.5 },
          // Leaves room for the floating WhatsApp button, which sits over this corner on phones.
          pr: { xs: 8, md: 3.5 },
          py: { xs: 1.5, md: 2.5 },
          bgcolor: "brand.navy",
          color: "brand.white",
          borderTopRightRadius: { md: "15px" },
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          {reading ? (
            <Typography sx={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.4, color: "brand.onNavyMuted" }}>
              {ct(pen ? "Dial to" : "Draw to")}
            </Typography>
          ) : null}
          <Typography
            sx={{
              fontSize: reading ? { xs: 28, md: 40 } : { xs: 22, md: 28 },
              fontWeight: 700,
              lineHeight: 1.2,
              letterSpacing: "-.03em",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {headline}
          </Typography>
        </Box>
        {result && !short ? (
          <Typography
            sx={{ flexShrink: 0, textAlign: "right", fontSize: 14, lineHeight: 1.5, color: "brand.onNavyMuted" }}
          >
            <Box component="span" sx={{ display: "block", color: "brand.white", fontWeight: 700 }}>
              {formatAmount(amountMcg!)}
            </Box>
            {formatMl(result.ml)}
          </Typography>
        ) : null}
      </Box>

      <Box sx={{ display: "flex", flexDirection: "column", p: { xs: 2.5, sm: 3.5 } }}>
        {note ? (
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1.25,
              mb: 2.5,
              p: 1.5,
              borderRadius: "10px",
              bgcolor: "brand.orange75",
              color: "brand.orange750",
            }}
          >
            <Typography sx={{ flex: "1 1 200px", fontSize: 14, fontWeight: 600, lineHeight: 1.5 }}>{note}</Typography>
            {betterWater ? (
              <Button variant="contained" size="small" onClick={() => setWaterMl(betterWater)} sx={{ minHeight: 40 }}>
                {say("Use {v0} ml of water", betterWater)}
              </Button>
            ) : null}
          </Box>
        ) : null}

        <Box
          sx={{
            flex: 1,
            display: "grid",
            gridTemplateColumns: { xs: "minmax(0, 1fr) 128px", sm: "minmax(0, 1fr) 176px" },
            gap: { xs: 1.5, sm: 3 },
            alignItems: "end",
          }}
        >
          <Box sx={{ height: { xs: 300, sm: 370 }, alignSelf: "center" }}>
            {pen ? (
              <PenDrawing
                waterMl={waterMl}
                dial={dial}
                label={
                  reading
                    ? say("A pen with {v0} ml in its 3 ml cartridge, dialled to {v1} units", waterMl, dial)
                    : say("A pen with {v0} ml in its 3 ml cartridge", waterMl)
                }
              />
            ) : (
              <VialDrawing
                waterMl={waterMl}
                text={vialText}
                label={say("A 3 ml vial with {v0} of peptide and {v1} ml of water", vialText, waterMl)}
              />
            )}
          </Box>

          <Box sx={{ p: { xs: 1.25, sm: 2 }, borderRadius: "12px", bgcolor: "brand.mintWash" }}>
            <Typography component="h3" sx={{ fontSize: 13, fontWeight: 700, lineHeight: 1.4, mb: 1.25 }}>
              {ct(pen ? "To fill the pen" : "To mix the vial")}
            </Typography>
            <Box sx={{ display: "grid", gap: 1 }}>
              {Array.from({ length: syringes }, (_, index) => (
                <MiniSyringe key={index} />
              ))}
            </Box>
            <Typography sx={{ mt: 1.25, fontSize: 15, fontWeight: 700, lineHeight: 1.35 }}>
              {syringes === 1 ? ct("1 full syringe") : say("{v0} full syringes", syringes)}
            </Typography>
            <Typography sx={{ mt: 0.5, fontSize: 12.5, lineHeight: 1.5, color: "text.secondary" }}>
              {say("{v0} × {v1} units = {v2} of BAC water", syringes, SYRINGE_UNITS, `${waterMl}\u00a0ml`)}
            </Typography>
          </Box>
        </Box>

        {mix && result && !short ? (
          <>
            <Box
              component="dl"
              sx={{
                m: 0,
                mt: 3,
                py: 1.75,
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                borderTop: "1px solid",
                borderBottom: "1px solid",
                borderColor: "divider",
              }}
            >
              <Fact label={ct("1 unit")} value={formatAmount(mcgPerUnit(mix))} />
              <Fact label={ct("1 ml")} value={formatAmount(mcgPerMl(mix))} />
              <Fact label={ct(pen ? "Presses per cartridge" : "Draws per vial")} value={String(result.times)} />
            </Box>
            <Typography sx={{ mt: 1.5, fontSize: 13, lineHeight: 1.6, color: "text.secondary" }}>
              {say(
                "{v0} mg ÷ {v1} ml = {v2} in 1 ml, or 100 units. So {v3} is {v4} units.",
                mix.mg,
                waterMl,
                formatAmount(mcgPerMl(mix)),
                formatAmount(amountMcg!),
                formatUnits(result.units),
              )}{" "}
              {pen
                ? result.times === 1
                  ? say("The cartridge holds {v0} mg: enough for 1 press of {v1}.", mix.mg, formatAmount(amountMcg!))
                  : say(
                      "The cartridge holds {v0} mg: enough for {v1} presses of {v2}.",
                      mix.mg,
                      result.times,
                      formatAmount(amountMcg!),
                    )
                : result.times === 1
                  ? say("The vial holds {v0} mg: enough for 1 draw of {v1}.", mix.mg, formatAmount(amountMcg!))
                  : say(
                      "The vial holds {v0} mg: enough for {v1} draws of {v2}.",
                      mix.mg,
                      result.times,
                      formatAmount(amountMcg!),
                    )}
            </Typography>
          </>
        ) : null}
      </Box>
    </Box>
  )
}
