import { describe, expect, it } from "vitest"
import { describeChoice, resolveOpenAt } from "./schedule"

const now = new Date(2026, 5, 1, 15, 30, 0, 0)

describe("letter schedule", () => {
  it("opens tomorrow morning at 8:00 local", () => {
    expect(resolveOpenAt("tomorrow-morning", now)).toEqual({
      opensAt: new Date(2026, 5, 2, 8, 0, 0, 0),
    })
  })

  it("opens a few days, a week, and a month from now", () => {
    const hour = 60 * 60 * 1000
    expect(resolveOpenAt("few-days", now)).toEqual({ opensAt: new Date(now.getTime() + 72 * hour) })
    expect(resolveOpenAt("next-week", now)).toEqual({ opensAt: new Date(now.getTime() + 7 * 24 * hour) })
    expect(resolveOpenAt("in-a-month", now)).toEqual({ opensAt: new Date(now.getTime() + 30 * 24 * hour) })
  })

  it("opens a picked date at 8:00, and refuses today or a blank date", () => {
    expect(resolveOpenAt({ kind: "date", date: "2026-06-03" }, now)).toEqual({
      opensAt: new Date(2026, 5, 3, 8, 0, 0, 0),
    })
    expect(resolveOpenAt({ kind: "date", date: "2026-06-01" }, now)).toEqual({ error: "Choose a later day." })
    expect(resolveOpenAt({ kind: "date", date: "" }, now)).toEqual({ error: "Choose a date." })
    expect(resolveOpenAt({ kind: "date", date: "2026-02-31" }, now)).toEqual({ error: "Choose a date." })
  })

  it("describes the preset choices without a countdown", () => {
    expect(describeChoice("few-days", now)).toBe("Opens about three days from now.")
    expect(describeChoice("next-week", now)).toBe("Opens about a week from now.")
    expect(describeChoice("in-a-month", now)).toBe("Opens about a month from now.")
    expect(describeChoice("tomorrow-morning", now)).toContain("Opens ")
  })
})
