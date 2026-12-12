// A quiet log of medications. No schedule and no reminders.
// Saved names live at mental-weather:medications.
// Each local day lives at mental-weather:medication_YYYY-MM-DD.
// Both are ordinary versioned records, so a backup includes them.

import { addDays, isIsoDay, todayIso } from "./days"
import { safeGetItem, safeRemoveItem, safeSetItem, validateVersionedData } from "./security"

const VERSION = "1.0.0"

export const MEDICATIONS_KEY = "mental-weather:medications"
export const MEDICATION_DAY_PREFIX = "mental-weather:medication_"

export const MAX_SAVED_MEDICATIONS = 24
export const MAX_MEDICATION_NAME = 60
export const MAX_MEDICATION_DOSE = 40
export const MAX_MEDICATION_NOTE = 140
export const MAX_MEDICATION_ENTRIES_PER_DAY = 18

export interface SavedMedication {
  id: string
  name: string
  dose: string
}

export interface MedicationEntry {
  id: string
  medicationId: string
  name: string
  takenAt: string
  dose: string
  note: string
}

export interface MedicationDay {
  date: string
  entries: MedicationEntry[]
}

export type AddMedicationResult =
  | { ok: true; item: SavedMedication; items: SavedMedication[] }
  | { ok: false; reason: "empty" | "duplicate" | "full" | "failed" }

export type RenameMedicationResult = "ok" | "empty" | "duplicate" | "missing" | "failed"

export type LogMedicationResult = "ok" | "missing" | "full" | "failed"

interface EntryPatch {
  dose?: string
  note?: string
}

export function loadSavedMedications(): SavedMedication[] {
  try {
    const versioned = validateVersionedData<unknown>(safeGetItem(MEDICATIONS_KEY))
    return readSavedList(versioned?.data)
  } catch (error) {
    console.error("Failed to load medications", error)
    return []
  }
}

export function addSavedMedication(name: string, dose: string): AddMedicationResult {
  const nextName = clip(name, MAX_MEDICATION_NAME)
  if (!nextName) return { ok: false, reason: "empty" }
  const items = loadSavedMedications()
  if (items.length >= MAX_SAVED_MEDICATIONS) return { ok: false, reason: "full" }
  if (items.some((item) => sameName(item.name, nextName))) return { ok: false, reason: "duplicate" }
  const item: SavedMedication = {
    id: newId(),
    name: nextName,
    dose: clip(dose, MAX_MEDICATION_DOSE),
  }
  const next = [...items, item]
  if (!saveSaved(next)) return { ok: false, reason: "failed" }
  return { ok: true, item, items: next }
}

export function renameSavedMedication(id: string, name: string): RenameMedicationResult {
  const nextName = clip(name, MAX_MEDICATION_NAME)
  if (!nextName) return "empty"
  const items = loadSavedMedications()
  const current = items.find((item) => item.id === id)
  if (!current) return "missing"
  if (sameName(current.name, nextName)) {
    if (current.name === nextName) return "ok"
  } else if (items.some((item) => item.id !== id && sameName(item.name, nextName))) {
    return "duplicate"
  }
  const next = items.map((item) => (item.id === id ? { ...item, name: nextName } : item))
  return saveSaved(next) ? "ok" : "failed"
}

export function setSavedDose(id: string, dose: string): boolean {
  const items = loadSavedMedications()
  const current = items.find((item) => item.id === id)
  if (!current) return false
  const nextDose = clip(dose, MAX_MEDICATION_DOSE)
  if (current.dose === nextDose) return true
  const next = items.map((item) => (item.id === id ? { ...item, dose: nextDose } : item))
  return saveSaved(next)
}

export function removeSavedMedication(id: string): SavedMedication[] {
  const next = loadSavedMedications().filter((item) => item.id !== id)
  saveSaved(next)
  return loadSavedMedications()
}

export function logMedication(id: string, now = new Date()): LogMedicationResult {
  if (Number.isNaN(now.getTime())) return "failed"
  const saved = loadSavedMedications().find((item) => item.id === id)
  if (!saved) return "missing"
  const date = todayIso(now)
  const entries = loadDayEntries(date)
  if (entries.length >= MAX_MEDICATION_ENTRIES_PER_DAY) return "full"
  const entry: MedicationEntry = {
    id: newId(),
    medicationId: saved.id,
    name: saved.name,
    takenAt: now.toISOString(),
    dose: saved.dose,
    note: "",
  }
  return writeDay(date, [...entries, entry]) ? "ok" : "failed"
}

export function updateMedicationEntry(date: string, id: string, patch: EntryPatch): boolean {
  const entries = loadDayEntries(date)
  let found = false
  const next = entries.map((entry) => {
    if (entry.id !== id) return entry
    found = true
    const dose = patch.dose === undefined ? entry.dose : clip(patch.dose, MAX_MEDICATION_DOSE)
    const note = patch.note === undefined ? entry.note : clip(patch.note, MAX_MEDICATION_NOTE)
    return { ...entry, dose, note }
  })
  if (!found) return false
  return writeDay(date, next)
}

export function removeMedicationEntry(date: string, id: string): boolean {
  const entries = loadDayEntries(date)
  const next = entries.filter((entry) => entry.id !== id)
  if (next.length === entries.length) return false
  return writeDay(date, next)
}

export function loadMedicationDay(date: string): MedicationEntry[] {
  return loadDayEntries(date)
}

export function listMedicationDays(): MedicationDay[] {
  const days: MedicationDay[] = []
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (!key?.startsWith(MEDICATION_DAY_PREFIX)) continue
      const date = key.slice(MEDICATION_DAY_PREFIX.length)
      if (!isIsoDay(date)) continue
      const entries = loadDayEntries(date)
      if (entries.length === 0) continue
      days.push({ date, entries: [...entries].reverse() })
    }
  } catch (error) {
    console.error("Failed to list medication days", error)
    return []
  }
  days.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
  return days
}

export function medicationDayHeading(date: string, today: string): string {
  if (!isIsoDay(date)) return date
  if (date === today) return "Today"
  if (isIsoDay(today) && date === addDays(today, -1)) return "Yesterday"
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!match) return date
  const when = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return when.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })
}

function saveSaved(items: SavedMedication[]): boolean {
  return safeSetItem(MEDICATIONS_KEY, { version: VERSION, data: { items } })
}

function loadDayEntries(date: string): MedicationEntry[] {
  if (!isIsoDay(date)) return []
  try {
    const versioned = validateVersionedData<unknown>(safeGetItem(dayKey(date)))
    return readEntries(versioned?.data)
  } catch (error) {
    console.error("Failed to load medication log", error)
    return []
  }
}

function writeDay(date: string, entries: MedicationEntry[]): boolean {
  if (!isIsoDay(date)) return false
  if (entries.length === 0) {
    safeRemoveItem(dayKey(date))
    return true
  }
  return safeSetItem(dayKey(date), { version: VERSION, data: { entries } })
}

function dayKey(date: string): string {
  return `${MEDICATION_DAY_PREFIX}${date}`
}

function readSavedList(data: unknown): SavedMedication[] {
  const raw = fieldOf(data, "items")
  if (!Array.isArray(raw)) return []
  const items: SavedMedication[] = []
  const seenIds = new Set<string>()
  const seenNames = new Set<string>()
  for (const entry of raw) {
    const item = readSaved(entry)
    if (!item || seenIds.has(item.id)) continue
    const folded = fold(item.name)
    if (seenNames.has(folded)) continue
    seenIds.add(item.id)
    seenNames.add(folded)
    items.push(item)
    if (items.length >= MAX_SAVED_MEDICATIONS) break
  }
  return items
}

function readSaved(value: unknown): SavedMedication | null {
  if (!isRecord(value)) return null
  const id = readId(value.id)
  const name = clip(value.name, MAX_MEDICATION_NAME)
  if (!id || !name) return null
  return { id, name, dose: clip(value.dose, MAX_MEDICATION_DOSE) }
}

function readEntries(data: unknown): MedicationEntry[] {
  const raw = fieldOf(data, "entries")
  if (!Array.isArray(raw)) return []
  const entries: MedicationEntry[] = []
  const seenIds = new Set<string>()
  for (const entry of raw) {
    const item = readEntry(entry)
    if (!item || seenIds.has(item.id)) continue
    seenIds.add(item.id)
    entries.push(item)
  }
  if (entries.length <= MAX_MEDICATION_ENTRIES_PER_DAY) return entries
  return entries.slice(-MAX_MEDICATION_ENTRIES_PER_DAY)
}

function readEntry(value: unknown): MedicationEntry | null {
  if (!isRecord(value)) return null
  const id = readId(value.id)
  const medicationId = readId(value.medicationId)
  const name = clip(value.name, MAX_MEDICATION_NAME)
  const takenAt = readTime(value.takenAt)
  if (!id || !medicationId || !name || !takenAt) return null
  return {
    id,
    medicationId,
    name,
    takenAt,
    dose: clip(value.dose, MAX_MEDICATION_DOSE),
    note: clip(value.note, MAX_MEDICATION_NOTE),
  }
}

function fieldOf(data: unknown, key: string): unknown {
  if (!isRecord(data)) return undefined
  for (const [entryKey, value] of Object.entries(data)) {
    if (entryKey === key) return value
  }
  return undefined
}

function readId(value: unknown): string {
  if (typeof value !== "string") return ""
  const id = value.trim()
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return ""
  return id
}

function readTime(value: unknown): string {
  if (typeof value !== "string") return ""
  const takenAt = value.trim()
  if (Number.isNaN(Date.parse(takenAt))) return ""
  return takenAt
}

function clip(value: unknown, max: number): string {
  if (typeof value !== "string") return ""
  return value.trim().slice(0, max)
}

function fold(name: string): string {
  return name.trim().toLocaleLowerCase()
}

function sameName(a: string, b: string): boolean {
  return fold(a) === fold(b)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function newId(): string {
  const cryptoObj = globalThis.crypto
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") return cryptoObj.randomUUID()
  return `med_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}
