// Run with: node --no-warnings --experimental-strip-types --test tests/peptide-calculator.test.mjs
import assert from "node:assert/strict"
import { register } from "node:module"
import { test } from "node:test"

register("./helpers/resolve-ts.mjs", import.meta.url)
const calc = await import("../src/lib/peptide-calculator.ts")

const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 0.01, `${message}: ${actual}`)
const vial = (mg, waterMl, amount) => calc.measure({ mg, waterMl }, amount, "vial")
const pen = (mg, waterMl, amount) => calc.measure({ mg, waterMl }, amount, "pen")

// [vial mg, water mL, amount mcg, units], read from the units tables printed in the book.
const BOOK_TABLES = {
  semaglutide: [
    [10, 4, 250, 10],
    [10, 4, 1700, 68],
    [10, 4, 2400, 96],
    [20, 4, 2400, 48],
  ],
  tirzepatide: [
    [5, 2, 2500, 100],
    [10, 2, 2500, 50],
    [15, 3, 15000, 300],
    [30, 1.5, 15000, 75],
    [30, 1.5, 2500, 12.5],
  ],
  retatrutide: [
    [10, 1, 1000, 10],
    [10, 1, 9000, 90],
    [20, 1, 1000, 5],
  ],
  liraglutide: [
    [10, 2, 600, 12],
    [5, 2, 2400, 96],
  ],
  "aod-9604": [
    [5, 5, 250, 25],
    [2, 2, 1000, 100],
    [5, 2, 250, 10],
  ],
  "mots-c": [
    [10, 2, 5000, 100],
    [20, 4, 7500, 150],
  ],
  "5-amino-1mq": [
    [100, 2, 50000, 100],
    [100, 4, 25000, 100],
  ],
  "bpc-157": [
    [5, 2, 125, 5],
    [5, 2, 1000, 40],
    [10, 4, 250, 10],
  ],
  "tb-500": [
    [10, 2, 2500, 50],
    [5, 2, 5000, 200],
  ],
  "ara-290": [
    [10, 2, 3000, 60],
    [10, 5, 4000, 200],
  ],
  "ghk-cu": [
    [50, 5, 1500, 15],
    [100, 10, 2000, 20],
  ],
  "melanotan-2": [
    [10, 5, 250, 12.5],
    [10, 2, 100, 2],
  ],
  ipamorelin: [
    [5, 5, 150, 15],
    [5, 2, 200, 8],
  ],
  "cjc-1295": [
    [5, 2, 500, 20],
    [2, 2, 1000, 100],
  ],
  tesamorelin: [
    [5, 2.5, 1500, 75],
    [10, 5, 2000, 100],
  ],
  "igf-1-lr3": [
    [1, 2, 60, 12],
    [1, 1, 20, 2],
  ],
  epitalon: [
    [10, 2, 5000, 100],
    [20, 4, 10000, 200],
  ],
  nad: [
    [500, 5, 100000, 100],
    [500, 2.5, 50000, 25],
  ],
  dsip: [
    [5, 5, 200, 20],
    [5, 2, 100, 4],
  ],
  "pt-141": [[10, 2, 1750, 35]],
  kpv: [
    [10, 5, 250, 12.5],
    [10, 2, 500, 10],
  ],
  glutathione: [
    [600, 3, 200000, 100],
    [600, 2, 600000, 200],
  ],
}

test("the calculator agrees with the units tables printed in the book", () => {
  const rows = Object.entries(BOOK_TABLES).flatMap(([id, table]) => table.map((row) => [id, ...row]))
  for (const [id, mg, waterMl, amount, units] of rows) near(vial(mg, waterMl, amount).units, units, `${id} ${amount}`)
  assert.ok(rows.length > 50)
})

test("a full U-100 syringe is 1 mL, so a pen cartridge takes three", () => {
  assert.deepEqual(calc.WATER_ML.map(calc.syringesToFill), [1, 2, 3])
  assert.equal(calc.syringesToFill(calc.CONTAINER_ML), 3)
})

test("an amount bigger than the vial is refused, and the whole vial is allowed", () => {
  assert.equal(vial(5, 2, 8000).problem, "over-vial")
  assert.equal(vial(5, 1, 5000).problem, null)
  assert.equal(vial(5, 1, 5000).times, 1)
})

test("more than one syringe, or one turn of the dial, is split", () => {
  const split = ({ problem, full, rest }) => [problem, full, rest]
  assert.deepEqual(split(vial(10, 3, 5000)), ["over-max", 1, 50])
  assert.deepEqual(split(pen(10, 3, 5000)), ["over-max", 2, 30])
  assert.deepEqual(split(pen(20, 3, 5000)), ["over-max", 1, 15])
  assert.deepEqual(split(pen(5, 3, 5000)), ["over-max", 5, 0])
  assert.equal(pen(10, 3, 2000).problem, null)
})

test("readings that are too small or between units are pointed out", () => {
  assert.equal(vial(50, 1, 250).problem, "too-small")
  const between = pen(10, 3, 250)
  assert.deepEqual([between.problem, between.nearest.units], ["between", 7])
  near(between.units, 7.5, "units")
  near(between.nearest.mcg, 233.33, "nearest, halfway goes down")
  assert.equal(vial(10, 2, 500).problem, null)
})

test("the suggested water always solves the problem", () => {
  let found = 0
  for (const container of ["vial", "pen"])
    for (const mg of calc.VIAL_SIZES_MG)
      for (const waterMl of calc.WATER_ML)
        for (const amount of calc.AMOUNTS_MCG) {
          const better = calc.suggestWater({ mg, waterMl }, amount, container)
          if (!better) continue
          found++
          assert.notEqual(better, waterMl)
          assert.equal(calc.measure({ mg, waterMl: better }, amount, container).problem, null)
        }
  assert.ok(found > 10)
})

test("typed numbers: a decimal comma is read, a thousands comma is refused", () => {
  assert.equal(calc.parseNumber("0,25").value, 0.25)
  assert.equal(calc.parseNumber("2.5").value, 2.5)
  assert.deepEqual(calc.parseNumber("1,000"), { value: null, problem: "thousands" })
  assert.equal(calc.parseNumber("abc").problem, "invalid")
  assert.equal(calc.parseNumber("0").value, null)
})

test("amounts are written in the unit people use", () => {
  assert.deepEqual([250, 1000, 2500, 66.6667, 10000].map(calc.formatAmount), [
    "250 mcg",
    "1 mg",
    "2.5 mg",
    "66.7 mcg",
    "10 mg",
  ])
})
