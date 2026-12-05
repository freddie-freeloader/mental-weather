// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest"
import { exportAll } from "../storage"
import { isKept, listKept, rememberKept } from "./kept"
import type { LovedSeal } from "./share"

const letter: LovedSeal = {
  to: "Ada",
  opensAt: "2026-06-02T08:00:00.000Z",
  tlock: "age-test-seal",
}

beforeEach(() => localStorage.clear())

describe("kept loved letters", () => {
  it("keeps a letter under a new key and leaves the backup alone", () => {
    expect(isKept(letter.tlock)).toBe(false)
    expect(rememberKept(letter, "2026-06-01T12:00:00.000Z")).toBe(true)
    expect(isKept(letter.tlock)).toBe(true)
    expect(rememberKept(letter, "2026-06-01T12:00:00.000Z")).toBe(true)
    expect(listKept()).toHaveLength(1)
    expect(listKept()[0]?.to).toBe("Ada")
    expect(Object.keys(localStorage).some((key) => key === "mental-weather:letters")).toBe(false)
    const backup = JSON.stringify(exportAll())
    expect(backup).not.toContain("kept_")
    expect(backup).not.toContain("age-test-seal")
  })
})
