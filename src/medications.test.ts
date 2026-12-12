// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest"
import { exportAll, importAll } from "./storage"
import {
  addSavedMedication,
  listMedicationDays,
  loadMedicationDay,
  loadSavedMedications,
  logMedication,
  medicationDayHeading,
  MEDICATION_DAY_PREFIX,
  MEDICATIONS_KEY,
  MAX_MEDICATION_ENTRIES_PER_DAY,
  MAX_MEDICATION_NAME,
  MAX_MEDICATION_NOTE,
  removeMedicationEntry,
  removeSavedMedication,
  renameSavedMedication,
  setSavedDose,
  updateMedicationEntry,
} from "./medications"

const morning = new Date(2025, 5, 1, 8, 30, 0)
const evening = new Date(2025, 5, 1, 21, 15, 0)
const nextDay = new Date(2025, 5, 2, 9, 0, 0)

describe("saved medications", () => {
  beforeEach(() => localStorage.clear())

  it("starts empty", () => {
    expect(loadSavedMedications()).toEqual([])
  })

  it("saves a name and an optional dose", () => {
    const saved = addSavedMedication("  Lithium  ", "  300 mg  ")
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    expect(saved.item.name).toBe("Lithium")
    expect(saved.item.dose).toBe("300 mg")
    expect(loadSavedMedications()).toEqual([saved.item])
    const raw = localStorage.getItem(MEDICATIONS_KEY)
    expect(raw).toContain("\"name\":\"Lithium\"")
    expect(raw?.startsWith("{\"version\":\"1.0.0\"")).toBe(true)
  })

  it("allows a blank dose", () => {
    const saved = addSavedMedication("Vitamin D", "   ")
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    expect(saved.item.dose).toBe("")
  })

  it("rejects an empty name, a duplicate, and a full list", () => {
    expect(addSavedMedication("   ", "10 mg").ok).toBe(false)
    const first = addSavedMedication("Lithium", "")
    expect(first.ok).toBe(true)
    const duplicate = addSavedMedication(" lithium ", "5 mg")
    expect(duplicate).toEqual({ ok: false, reason: "duplicate" })
    localStorage.clear()
    for (let index = 0; index < 24; index += 1) {
      expect(addSavedMedication(`Med ${index}`, "").ok).toBe(true)
    }
    expect(addSavedMedication("One more", "")).toEqual({ ok: false, reason: "full" })
  })

  it("renames, changes the usual dose, and removes a saved medication", () => {
    const saved = addSavedMedication("Lithium", "300 mg")
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    expect(renameSavedMedication(saved.item.id, "Quetiapine")).toBe("ok")
    expect(loadSavedMedications()[0]?.name).toBe("Quetiapine")
    expect(renameSavedMedication(saved.item.id, "  ")).toBe("empty")
    expect(setSavedDose(saved.item.id, "25 mg")).toBe(true)
    expect(loadSavedMedications()[0]?.dose).toBe("25 mg")
    expect(removeSavedMedication(saved.item.id)).toEqual([])
  })

  it("drops corrupt saved medications", () => {
    localStorage.setItem(MEDICATIONS_KEY, "{nope")
    expect(loadSavedMedications()).toEqual([])
    localStorage.setItem(MEDICATIONS_KEY, JSON.stringify({
      version: "1.0.0",
      data: {
        items: [
          { id: "ok_1", name: "Lithium", dose: "300 mg" },
          { id: "ok_1", name: "Duplicate id", dose: "" },
          { id: "bad id", name: "Nope", dose: "" },
          { name: "Missing id" },
          { id: "ok_2", name: "  lithium ", dose: "5" },
        ],
      },
    }))
    expect(loadSavedMedications().map((item) => item.name)).toEqual(["Lithium"])
  })
})

describe("medication log", () => {
  beforeEach(() => localStorage.clear())

  it("logs a tap with the current time and the usual dose", () => {
    const saved = addSavedMedication("Lithium", "300 mg")
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    expect(logMedication(saved.item.id, morning)).toBe("ok")
    const entries = loadMedicationDay("2025-06-01")
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({
      medicationId: saved.item.id,
      name: "Lithium",
      dose: "300 mg",
      note: "",
      takenAt: morning.toISOString(),
    })
    const key = `${MEDICATION_DAY_PREFIX}2025-06-01`
    expect(localStorage.getItem(key)).toContain(morning.toISOString())
  })

  it("keeps days apart and lists the newest day first", () => {
    const saved = addSavedMedication("Lithium", "")
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    logMedication(saved.item.id, morning)
    logMedication(saved.item.id, evening)
    logMedication(saved.item.id, nextDay)
    const days = listMedicationDays()
    expect(days.map((day) => day.date)).toEqual(["2025-06-02", "2025-06-01"])
    expect(days[1]?.entries.map((entry) => entry.takenAt)).toEqual([
      evening.toISOString(),
      morning.toISOString(),
    ])
    expect(loadMedicationDay("2025-06-01").map((entry) => entry.takenAt)).toEqual([
      morning.toISOString(),
      evening.toISOString(),
    ])
  })

  it("keeps the logged name after the saved medication changes", () => {
    const saved = addSavedMedication("Lithium", "300 mg")
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    logMedication(saved.item.id, morning)
    expect(renameSavedMedication(saved.item.id, "Quetiapine")).toBe("ok")
    expect(setSavedDose(saved.item.id, "25 mg")).toBe(true)
    logMedication(saved.item.id, evening)
    removeSavedMedication(saved.item.id)
    const entries = loadMedicationDay("2025-06-01")
    expect(entries.map((entry) => entry.name)).toEqual(["Lithium", "Quetiapine"])
    expect(entries.map((entry) => entry.dose)).toEqual(["300 mg", "25 mg"])
  })

  it("edits a dose or note and removes an entry", () => {
    const saved = addSavedMedication("Lithium", "300 mg")
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    logMedication(saved.item.id, morning)
    const entry = loadMedicationDay("2025-06-01")[0]
    expect(entry).toBeTruthy()
    if (!entry) return
    expect(updateMedicationEntry("2025-06-01", entry.id, { note: "with breakfast", dose: "150 mg" })).toBe(true)
    expect(loadMedicationDay("2025-06-01")[0]).toMatchObject({ dose: "150 mg", note: "with breakfast" })
    const raw = localStorage.getItem(`${MEDICATION_DAY_PREFIX}2025-06-01`)
    expect(raw).toContain("with breakfast")
    expect(raw).not.toContain("&lt;")
    expect(removeMedicationEntry("2025-06-01", entry.id)).toBe(true)
    expect(loadMedicationDay("2025-06-01")).toEqual([])
    expect(localStorage.getItem(`${MEDICATION_DAY_PREFIX}2025-06-01`)).toBeNull()
    expect(removeMedicationEntry("2025-06-01", entry.id)).toBe(false)
  })

  it("caps a day and ignores a missing medication", () => {
    const saved = addSavedMedication("Lithium", "")
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    for (let index = 0; index < MAX_MEDICATION_ENTRIES_PER_DAY; index += 1) {
      expect(logMedication(saved.item.id, morning)).toBe("ok")
    }
    expect(logMedication(saved.item.id, morning)).toBe("full")
    expect(loadMedicationDay("2025-06-01")).toHaveLength(MAX_MEDICATION_ENTRIES_PER_DAY)
    expect(logMedication("missing", morning)).toBe("missing")
    const raw = localStorage.getItem(`${MEDICATION_DAY_PREFIX}2025-06-01`)
    expect(raw).toBeTruthy()
    if (!raw) return
    expect(raw.length).toBeLessThanOrEqual(10 * 1024)
  })

  it("drops invalid entries and tolerates corrupt storage", () => {
    localStorage.setItem(`${MEDICATION_DAY_PREFIX}2025-06-01`, "{nope")
    expect(loadMedicationDay("2025-06-01")).toEqual([])
    localStorage.setItem(`${MEDICATION_DAY_PREFIX}2025-06-02`, JSON.stringify({
      version: "1.0.0",
      data: {
        entries: [
          { id: "bad", medicationId: "med_1", name: "Lithium", takenAt: "nope" },
          { id: "ok_1", medicationId: "med_1", name: "Lithium", takenAt: morning.toISOString(), dose: "300 mg", note: "x".repeat(MAX_MEDICATION_NOTE + 20) },
        ],
      },
    }))
    const entries = loadMedicationDay("2025-06-02")
    expect(entries).toHaveLength(1)
    expect(entries[0]?.note).toHaveLength(MAX_MEDICATION_NOTE)
    expect(medicationDayHeading("2025-06-02", "2025-06-02")).toBe("Today")
    expect(medicationDayHeading("2025-06-01", "2025-06-02")).toBe("Yesterday")
    expect(medicationDayHeading("nope", "2025-06-02")).toBe("nope")
  })

  it("round-trips through a backup", () => {
    const saved = addSavedMedication("Lithium", "300 mg")
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    logMedication(saved.item.id, morning)
    updateMedicationEntry("2025-06-01", loadMedicationDay("2025-06-01")[0]?.id ?? "", { note: "a < b & c" })
    const backup = JSON.stringify(exportAll())
    localStorage.clear()
    expect(importAll(backup)).toBe(2)
    expect(loadSavedMedications().map((item) => item.name)).toEqual(["Lithium"])
    expect(loadMedicationDay("2025-06-01")[0]).toMatchObject({ name: "Lithium", note: "a < b & c" })
    expect(localStorage.getItem(`${MEDICATION_DAY_PREFIX}2025-06-01`)).toContain("a < b & c")
    expect(localStorage.getItem(`${MEDICATION_DAY_PREFIX}2025-06-01`)).not.toContain("&amp;")
  })

  it("clips a very long name", () => {
    const saved = addSavedMedication("N".repeat(MAX_MEDICATION_NAME + 15), "")
    expect(saved.ok).toBe(true)
    if (!saved.ok) return
    expect(saved.item.name).toHaveLength(MAX_MEDICATION_NAME)
  })

  it("reports a failed save", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {})
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full")
    })
    expect(addSavedMedication("Lithium", "")).toEqual({ ok: false, reason: "failed" })
    setItem.mockRestore()
    error.mockRestore()
  })
})
