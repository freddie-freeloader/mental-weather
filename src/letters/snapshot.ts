import { analyzeSet, DEFAULT_ARCHETYPE_SET_ID, getArchetypeSet, isArchetypeSetId } from "../archetypes"
import { todayIso } from "../days"
import { validateVersionedData } from "../security"
import type { CheckInKind } from "../storage"

export interface MoodSnapshot {
  kind: CheckInKind
  date: string
  mood: number | null
  energy: number | null
  note: string
  archetypeName: string
  archetypeEmoji: string
}

const NOTE_MAX = 280

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function finiteNumber(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null
  return value
}

function shortNote(value: unknown): string {
  if (typeof value !== "string") return ""
  const trimmed = value.trim()
  if (trimmed.length <= NOTE_MAX) return trimmed
  return trimmed.slice(0, NOTE_MAX)
}

function readCheckIn(kind: CheckInKind, now: Date): Record<string, unknown> | null {
  const key = `mental-weather:${kind}_${todayIso(now)}`
  let raw: string | null = null
  try {
    raw = localStorage.getItem(key)
  } catch {
    return null
  }
  const versioned = validateVersionedData<unknown>(raw)
  if (!versioned || !isRecord(versioned.data)) return null
  return versioned.data
}

function archetypeSet() {
  let id = DEFAULT_ARCHETYPE_SET_ID
  try {
    const raw = localStorage.getItem("mental-weather:settings")
    if (!raw) return getArchetypeSet(id)
    const parsed: unknown = JSON.parse(raw)
    if (isRecord(parsed) && isRecord(parsed.data) && isArchetypeSetId(parsed.data.archetypeSet)) {
      id = parsed.data.archetypeSet
    }
  } catch {
    id = DEFAULT_ARCHETYPE_SET_ID
  }
  return getArchetypeSet(id)
}

function fromCheckIn(kind: CheckInKind, data: Record<string, unknown>, now: Date): MoodSnapshot {
  const evening = kind === "evening"
  let archetypeName = ""
  let archetypeEmoji = ""
  if (evening) {
    const analysis = analyzeSet(data, archetypeSet())
    archetypeName = analysis.archetype.name
    archetypeEmoji = analysis.archetype.emoji
  }
  return {
    kind,
    date: todayIso(now),
    mood: finiteNumber(data[evening ? "averageMood" : "morningMood"]),
    energy: finiteNumber(data[evening ? "averageEnergy" : "morningEnergy"]),
    note: shortNote(data[evening ? "notes" : "otherSleepNotes"]),
    archetypeName,
    archetypeEmoji,
  }
}

/** Evening check-in when it exists, otherwise the morning one. Nothing, if neither was saved. */
export function captureSnapshot(now: Date): MoodSnapshot | null {
  const evening = readCheckIn("evening", now)
  if (evening) return fromCheckIn("evening", evening, now)
  const morning = readCheckIn("morning", now)
  if (morning) return fromCheckIn("morning", morning, now)
  return null
}

export function isMoodSnapshot(value: unknown): value is MoodSnapshot {
  if (!isRecord(value)) return false
  if (value.kind !== "morning" && value.kind !== "evening") return false
  if (typeof value.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.date)) return false
  if (finiteNumber(value.mood) === null && value.mood !== null) return false
  if (finiteNumber(value.energy) === null && value.energy !== null) return false
  if (typeof value.note !== "string" || value.note.length > NOTE_MAX) return false
  if (typeof value.archetypeName !== "string" || value.archetypeName.length > 80) return false
  if (typeof value.archetypeEmoji !== "string" || value.archetypeEmoji.length > 16) return false
  return true
}

export function cloneSnapshot(value: MoodSnapshot): MoodSnapshot {
  return {
    kind: value.kind,
    date: value.date,
    mood: value.mood,
    energy: value.energy,
    note: value.note,
    archetypeName: value.archetypeName,
    archetypeEmoji: value.archetypeEmoji,
  }
}

export function formatScore(value: number | null): string {
  if (value === null) return "Not noted"
  const rounded = Math.round(value * 10) / 10
  const normal = Object.is(rounded, -0) ? 0 : rounded
  const text = normal.toFixed(1)
  return text.endsWith(".0") ? text.slice(0, -2) : text
}
