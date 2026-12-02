import { describe, expect, it, vi } from "vitest"
import { wallInstant } from "./zonedTime"

describe("zoned time", () => {
  it("builds one formatter per time zone", () => {
    const spy = vi.spyOn(Intl, "DateTimeFormat")
    wallInstant("2026-06-03", "09:00", "Europe/Berlin")
    const berlinCalls = () => spy.mock.calls.filter((args) => isBerlin(args)).length
    const afterFirst = berlinCalls()
    expect(afterFirst).toBeGreaterThan(0)
    wallInstant("2026-06-03", "15:30", "Europe/Berlin")
    expect(berlinCalls()).toBe(afterFirst)
    spy.mockRestore()
  })
})

function isBerlin(args: unknown[]): boolean {
  const options = args[1]
  if (typeof options !== "object" || options === null) return false
  return Reflect.get(options, "timeZone") === "Europe/Berlin"
}
