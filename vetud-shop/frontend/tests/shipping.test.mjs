import assert from "node:assert/strict"
import { register } from "node:module"
import test from "node:test"

register("./helpers/resolve-ts.mjs", import.meta.url)

const { addBusinessDays, arrivalDates, worthOffering } = await import("../src/lib/shipping.ts")

const day = (date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
const ids = (offers) => worthOffering(offers).map((offer) => offer.id)

test("weekends, Christmas and New Year's Day are not delivery days", () => {
  // Friday 18 December 2026
  assert.equal(day(addBusinessDays(new Date(2026, 11, 18), 1)), "2026-12-21")
  assert.equal(day(addBusinessDays(new Date(2026, 11, 24), 1)), "2026-12-28")
  assert.equal(day(addBusinessDays(new Date(2026, 11, 31), 1)), "2027-1-4")
})

test("arrival counts our packing days before the courier's days", () => {
  const { first, last } = arrivalDates({ min: 1, max: 2 }, new Date(2026, 11, 18))
  assert.equal(day(first), "2026-12-22")
  assert.equal(day(last), "2026-12-24")
})

test("a dearer delivery that is no faster is not offered", () => {
  const standard = { id: "standard", amount: 24.95, days: { min: 1, max: 2 } }
  const express = { id: "express", amount: 50, days: { min: 1, max: 2 } }
  assert.deepEqual(ids([standard, express]), ["standard"])
  assert.deepEqual(ids([{ ...standard, amount: 0 }, express]), ["standard"])
})

test("a faster delivery is offered, whatever it costs", () => {
  const standard = { id: "standard", amount: 24.95, days: { min: 2, max: 4 } }
  const express = { id: "express", amount: 50, days: { min: 1, max: 2 } }
  assert.deepEqual(ids([standard, express]), ["standard", "express"])
})

test("an option is kept when its days are unknown or its price is the same", () => {
  const standard = { id: "standard", amount: 24.95, days: { min: 1, max: 2 } }
  assert.deepEqual(ids([standard, { id: "other", amount: 50, days: null }]), ["standard", "other"])
  assert.deepEqual(ids([standard, { id: "other", amount: 24.95, days: { min: 1, max: 2 } }]), ["standard", "other"])
})
