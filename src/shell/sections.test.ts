import { expect, test } from "vitest"
import { LETTERS_SECTION, initialSection, sectionLabels } from "./sections"

test("section order keeps letters last", () => {
  const labels = sectionLabels("My Animal")
  expect(labels[0]).toBe("Morning Check-In")
  expect(labels[2]).toBe("My Animal")
  expect(labels[7]).toBe("Medication")
  expect(labels[LETTERS_SECTION]).toBe("Letters")
  expect(labels).toHaveLength(12)
})

test("the evening section starts at 16:00", () => {
  expect(initialSection(new Date(2026, 5, 15, 15, 59))).toBe(0)
  expect(initialSection(new Date(2026, 5, 15, 16, 0))).toBe(1)
})
