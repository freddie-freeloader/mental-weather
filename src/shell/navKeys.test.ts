import { expect, test } from "vitest"
import { isNavKey, nextTabOffset } from "./navKeys"

test("arrow keys wrap around the visible tabs", () => {
  expect(nextTabOffset("ArrowRight", 2, 4)).toBe(3)
  expect(nextTabOffset("ArrowDown", 3, 4)).toBe(0)
  expect(nextTabOffset("ArrowLeft", 0, 4)).toBe(3)
  expect(nextTabOffset("ArrowUp", 0, 4)).toBe(3)
})

test("home and end jump to the ends", () => {
  expect(nextTabOffset("Home", 2, 5)).toBe(0)
  expect(nextTabOffset("End", 1, 5)).toBe(4)
})

test("only section keys move the bar", () => {
  expect(isNavKey("ArrowDown")).toBe(true)
  expect(isNavKey("Enter")).toBe(false)
  expect(isNavKey("Escape")).toBe(false)
})
