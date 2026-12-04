import { expect, test } from "vitest"
import { greetingText, todayLabel } from "./greeting"

test("the greeting follows the hour", () => {
  expect(greetingText(new Date(2026, 5, 15, 11, 59))).toBe("Good morning")
  expect(greetingText(new Date(2026, 5, 15, 12, 0))).toBe("Good afternoon")
  expect(greetingText(new Date(2026, 5, 15, 16, 59))).toBe("Good afternoon")
  expect(greetingText(new Date(2026, 5, 15, 17, 0))).toBe("Good evening")
})

test("the day line names the date", () => {
  expect(todayLabel(new Date(2026, 5, 16, 20, 0))).toContain("16")
})
