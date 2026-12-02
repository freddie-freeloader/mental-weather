// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest"
import { exportAll, importAll, importBackup, listDays } from "../storage"
import {
  LETTERS_KEY,
  deleteLetter,
  dismissReady,
  letterStorageKeyChanged,
  loadLetterFile,
  readyLetters,
  rememberSealed,
  restoreLettersBackup,
  type SealedLetter,
} from "./store"

const sealed: SealedLetter = {
  id: "letter-one-abcd",
  state: "sealed",
  writtenAt: "2026-06-01T15:30:00.000Z",
  opensAt: "2026-06-02T08:00:00.000Z",
  releaseRound: 29194612,
  tlock: "age-ciphertext-not-the-secret",
  hasSnapshot: false,
}

beforeEach(() => localStorage.clear())

describe("letter backups", () => {
  it("round-trips letters in an optional backup field", () => {
    expect(rememberSealed(sealed)).toBe(true)
    expect(LETTERS_KEY).toBe("mental-weather:letters")
    const raw = localStorage.getItem(LETTERS_KEY)
    expect(raw).toContain("age-ciphertext-not-the-secret")
    expect(raw).not.toContain("Dear future")

    const exported = exportAll()
    expect(exported.letters).toEqual({
      letters: [sealed],
      dismissedIds: [],
    })
    expect(exported.entries).not.toHaveProperty("letters")

    localStorage.clear()
    expect(importAll(JSON.stringify(exported))).toBe(0)
    expect(loadLetterFile().letters).toEqual([sealed])
  })

  it("imports old backups that have no letters field and leaves existing letters alone", () => {
    expect(rememberSealed(sealed)).toBe(true)
    const old = {
      app: "mental-weather",
      version: "1.0.0",
      entries: { "morning_2025-01-01": { notes: "still here" } },
      settings: { medicationName: "Lithium" },
    }
    expect(importAll(JSON.stringify(old))).toBe(1)
    expect(loadLetterFile().letters).toEqual([sealed])
    expect(listDays("morning")).toEqual([{ date: "2025-01-01", data: { notes: "still here" } }])
    expect(localStorage.getItem("mental-weather:morning_2025-01-01")).toContain('"version":"1.0.0"')
  })

  it("imports a backup with no letters into an empty browser", () => {
    const old = {
      app: "mental-weather",
      entries: { "evening_2025-03-01": { averageMood: 3 } },
    }
    expect(importAll(JSON.stringify(old))).toBe(1)
    expect(loadLetterFile().letters).toEqual([])
    expect(localStorage.getItem(LETTERS_KEY)).toBeNull()
    expect(exportAll().letters).toBeUndefined()
  })

  it("refuses a letters list that would drop records and keeps what is stored", () => {
    rememberSealed(sealed)
    const result = importBackup(JSON.stringify({
      app: "mental-weather",
      entries: { "morning_2025-01-01": { notes: "kept" } },
      letters: { letters: [{ nope: true }], dismissedIds: [] },
    }))
    expect(result).toEqual({ count: 1, letters: "unchanged" })
    expect(loadLetterFile().letters).toEqual([sealed])
    expect(listDays("morning")).toEqual([{ date: "2025-01-01", data: { notes: "kept" } }])
  })

  it("accepts an explicitly empty letters list", () => {
    rememberSealed(sealed)
    const result = importBackup(JSON.stringify({
      app: "mental-weather",
      entries: {},
      letters: { letters: [] },
    }))
    expect(result.letters).toBe("restored")
    expect(loadLetterFile().letters).toEqual([])
    expect(localStorage.getItem(LETTERS_KEY)).toBeNull()
  })

  it("treats the letters key and a storage clear as changes", () => {
    expect(letterStorageKeyChanged(LETTERS_KEY)).toBe(true)
    expect(letterStorageKeyChanged(null)).toBe(true)
    expect(letterStorageKeyChanged("mental-weather:settings")).toBe(false)
  })

  it("skips an invalid letters field without dropping other entries", () => {
    rememberSealed(sealed)
    const json = JSON.stringify({
      app: "mental-weather",
      entries: { "morning_2025-01-01": { notes: "kept" } },
      letters: "nope",
    })
    expect(importAll(json)).toBe(1)
    expect(loadLetterFile().letters).toEqual([sealed])
    expect(restoreLettersBackup({ letters: [] })).toBe(true)
    expect(loadLetterFile().letters).toEqual([])
  })

  it("dismisses a ready letter once, without deleting it", () => {
    rememberSealed(sealed)
    const later = new Date("2026-06-03T12:00:00.000Z")
    expect(readyLetters(loadLetterFile(), later).map((letter) => letter.id)).toEqual([sealed.id])
    dismissReady(later)
    expect(readyLetters(loadLetterFile(), later)).toEqual([])
    expect(loadLetterFile().letters).toEqual([sealed])
    expect(readyLetters(loadLetterFile(), new Date("2026-06-01T12:00:00.000Z"))).toEqual([])
  })

  it("deletes a letter and drops the key when nothing remains", () => {
    rememberSealed(sealed)
    deleteLetter(sealed.id)
    expect(localStorage.getItem(LETTERS_KEY)).toBeNull()
    expect(loadLetterFile().letters).toEqual([])
  })
})
