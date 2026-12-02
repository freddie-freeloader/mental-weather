import { cloneSnapshot, isMoodSnapshot, type MoodSnapshot } from "./snapshot"

export const LETTERS_KEY = "mental-weather:letters"
export const LETTERS_EVENT = "mental-weather:letters-changed"

const VERSION = "1.0.0"
const MAX_LETTERS = 40
const MAX_JSON = 200_000
const MAX_BODY = 4_000
const MAX_TLOCK = 20_000

export interface SealedLetter {
  id: string
  state: "sealed"
  writtenAt: string
  opensAt: string
  releaseRound: number
  tlock: string
  hasSnapshot: boolean
}

export interface OpenedLetter {
  id: string
  state: "opened"
  writtenAt: string
  opensAt: string
  openedAt: string
  body: string
  snapshot: MoodSnapshot | null
}

export type LetterRecord = SealedLetter | OpenedLetter

export interface LetterFile {
  letters: LetterRecord[]
  dismissedIds: string[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isId(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{8,80}$/.test(value)
}

function isWhen(value: unknown): value is string {
  return typeof value === "string" && value.length >= 16 && value.length <= 40 && !Number.isNaN(Date.parse(value))
}

function isSealed(value: unknown): value is SealedLetter {
  if (!isRecord(value)) return false
  return (
    isId(value.id) &&
    value.state === "sealed" &&
    isWhen(value.writtenAt) &&
    isWhen(value.opensAt) &&
    typeof value.releaseRound === "number" &&
    Number.isInteger(value.releaseRound) &&
    value.releaseRound >= 1 &&
    typeof value.tlock === "string" &&
    value.tlock.length > 0 &&
    value.tlock.length <= MAX_TLOCK &&
    typeof value.hasSnapshot === "boolean"
  )
}

function isOpened(value: unknown): value is OpenedLetter {
  if (!isRecord(value)) return false
  if (value.snapshot !== null && !isMoodSnapshot(value.snapshot)) return false
  return (
    isId(value.id) &&
    value.state === "opened" &&
    isWhen(value.writtenAt) &&
    isWhen(value.opensAt) &&
    isWhen(value.openedAt) &&
    typeof value.body === "string" &&
    value.body.length > 0 &&
    value.body.length <= MAX_BODY
  )
}

function parseLetter(value: unknown): LetterRecord | null {
  if (isSealed(value)) {
    return {
      id: value.id,
      state: "sealed",
      writtenAt: value.writtenAt,
      opensAt: value.opensAt,
      releaseRound: value.releaseRound,
      tlock: value.tlock,
      hasSnapshot: value.hasSnapshot,
    }
  }
  if (isOpened(value)) {
    return {
      id: value.id,
      state: "opened",
      writtenAt: value.writtenAt,
      opensAt: value.opensAt,
      openedAt: value.openedAt,
      body: value.body,
      snapshot: value.snapshot === null ? null : cloneSnapshot(value.snapshot),
    }
  }
  return null
}

function dismissedFrom(value: Record<string, unknown>): string[] {
  const dismissedIds: string[] = []
  if (!Array.isArray(value.dismissedIds)) return dismissedIds
  for (const id of value.dismissedIds) {
    if (!isId(id) || dismissedIds.includes(id)) continue
    dismissedIds.push(id)
    if (dismissedIds.length >= MAX_LETTERS) break
  }
  return dismissedIds
}

export function parseLetterFile(value: unknown): LetterFile | null {
  if (!isRecord(value) || !Array.isArray(value.letters)) return null
  const letters: LetterRecord[] = []
  const seen = new Set<string>()
  for (const entry of value.letters) {
    const letter = parseLetter(entry)
    if (!letter || seen.has(letter.id)) continue
    seen.add(letter.id)
    letters.push(letter)
    if (letters.length >= MAX_LETTERS) break
  }
  return { letters, dismissedIds: dismissedFrom(value) }
}

/** A backup must keep every letter record. Dropping one would look like an empty shelf. */
export function parseLetterBackup(value: unknown): LetterFile | null {
  if (!isRecord(value) || !Array.isArray(value.letters)) return null
  const letters: LetterRecord[] = []
  const seen = new Set<string>()
  for (const entry of value.letters) {
    const letter = parseLetter(entry)
    if (!letter || seen.has(letter.id) || letters.length >= MAX_LETTERS) return null
    seen.add(letter.id)
    letters.push(letter)
  }
  return { letters, dismissedIds: dismissedFrom(value) }
}

export function letterStorageKeyChanged(key: string | null): boolean {
  return key === null || key === LETTERS_KEY
}

function notify(): void {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(LETTERS_EVENT))
}

export function loadLetterFile(): LetterFile {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(LETTERS_KEY)
  } catch {
    return { letters: [], dismissedIds: [] }
  }
  if (!raw) return { letters: [], dismissedIds: [] }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed)) return { letters: [], dismissedIds: [] }
    const file = parseLetterFile(parsed.data)
    return file ?? { letters: [], dismissedIds: [] }
  } catch {
    return { letters: [], dismissedIds: [] }
  }
}

export function writeLetterFile(file: LetterFile): boolean {
  const payload = { version: VERSION, data: file }
  let json = ""
  try {
    json = JSON.stringify(payload)
  } catch {
    return false
  }
  if (json.length > MAX_JSON) return false
  try {
    localStorage.setItem(LETTERS_KEY, json)
  } catch {
    return false
  }
  notify()
  return true
}

export function lettersBackup(): LetterFile | undefined {
  const file = loadLetterFile()
  if (file.letters.length === 0 && file.dismissedIds.length === 0) return undefined
  return file
}

export function restoreLettersBackup(value: unknown): boolean {
  const file = parseLetterBackup(value)
  if (!file) return false
  if (file.letters.length === 0 && file.dismissedIds.length === 0) {
    try {
      localStorage.removeItem(LETTERS_KEY)
    } catch {
      return false
    }
    notify()
    return true
  }
  return writeLetterFile(file)
}

export function sealedLetters(file: LetterFile): SealedLetter[] {
  return file.letters.filter((letter): letter is SealedLetter => letter.state === "sealed")
}

export function openedLetters(file: LetterFile): OpenedLetter[] {
  return file.letters
    .filter((letter): letter is OpenedLetter => letter.state === "opened")
    .slice()
    .sort((a, b) => b.openedAt.localeCompare(a.openedAt))
}

export function readyLetters(file: LetterFile, now: Date): SealedLetter[] {
  const nowMs = now.getTime()
  return sealedLetters(file)
    .filter((letter) => {
      const opens = Date.parse(letter.opensAt)
      return Number.isFinite(opens) && opens <= nowMs && !file.dismissedIds.includes(letter.id)
    })
    .sort((a, b) => a.opensAt.localeCompare(b.opensAt))
}

export function rememberSealed(letter: SealedLetter): boolean {
  if (!isSealed(letter)) return false
  const file = loadLetterFile()
  if (file.letters.length >= MAX_LETTERS) return false
  if (file.letters.some((entry) => entry.id === letter.id)) return false
  return writeLetterFile({ ...file, letters: [letter, ...file.letters] })
}

export function markOpened(id: string, body: string, snapshot: MoodSnapshot | null, openedAt: string): boolean {
  const file = loadLetterFile()
  const index = file.letters.findIndex((letter) => letter.id === id && letter.state === "sealed")
  const current = file.letters[index]
  if (!current || current.state !== "sealed") return false
  const opened: OpenedLetter = {
    id,
    state: "opened",
    writtenAt: current.writtenAt,
    opensAt: current.opensAt,
    openedAt,
    body,
    snapshot,
  }
  const letters = file.letters.slice()
  letters[index] = opened
  return writeLetterFile({
    letters,
    dismissedIds: file.dismissedIds.filter((dismissed) => dismissed !== id),
  })
}

export function dismissReady(now: Date): void {
  const file = loadLetterFile()
  const ids = new Set(file.dismissedIds)
  for (const letter of readyLetters(file, now)) ids.add(letter.id)
  writeLetterFile({ ...file, dismissedIds: [...ids] })
}

export function deleteLetter(id: string): void {
  const file = loadLetterFile()
  const next = file.letters.filter((letter) => letter.id !== id)
  if (next.length === 0 && file.dismissedIds.every((dismissed) => dismissed === id)) {
    try {
      localStorage.removeItem(LETTERS_KEY)
    } catch {
      return
    }
    notify()
    return
  }
  writeLetterFile({
    letters: next,
    dismissedIds: file.dismissedIds.filter((dismissed) => dismissed !== id),
  })
}

