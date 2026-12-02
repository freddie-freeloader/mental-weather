import { inRange, isIsoDay, type DateRange } from "./days"

export interface StoredDay {
  date: string
  values: Record<string, unknown>
}

export interface DayRecord {
  date: string
  morning: Record<string, unknown> | null
  evening: Record<string, unknown> | null
}

export interface TrackedQuestion {
  id: string
  section: string
  label: string
  when: "morning" | "evening"
  type: "slider" | "number" | "text" | "textarea"
  min: number | null
  max: number | null
}

export interface MoodReading {
  date: string
  mood: number
  source: "evening" | "morning"
  morning: Record<string, unknown> | null
  evening: Record<string, unknown> | null
}

export const CLOCK_IDS: ReadonlySet<string> = new Set([
  "bedTime",
  "wakeUpTime",
  "hadMigraine",
  "hadDejaVu",
])

export const CORE_IDS: ReadonlySet<string> = new Set([
  "morningMood",
  "morningEnergy",
  "averageMood",
  "averageEnergy",
  "selfWorth",
])

export function readNumber(values: Record<string, unknown>, id: string): number | null {
  const value = values[id]
  if (typeof value !== "number" || !Number.isFinite(value)) return null
  return value
}

export function readText(values: Record<string, unknown>, id: string): string {
  const value = values[id]
  if (typeof value !== "string") return ""
  return value.trim()
}

export function mergeDays(morning: StoredDay[], evening: StoredDay[], range: DateRange | null): DayRecord[] {
  const byDate = new Map<string, DayRecord>()
  const take = (kind: "morning" | "evening", entries: StoredDay[]) => {
    for (const entry of entries) {
      if (range ? !inRange(entry.date, range) : !isIsoDay(entry.date)) continue
      const current = byDate.get(entry.date) ?? { date: entry.date, morning: null, evening: null }
      current[kind] = entry.values
      byDate.set(entry.date, current)
    }
  }
  take("morning", morning)
  take("evening", evening)
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

export function moodReadings(days: DayRecord[]): MoodReading[] {
  const out: MoodReading[] = []
  for (const day of days) {
    const eveningMood = day.evening ? readNumber(day.evening, "averageMood") : null
    if (eveningMood !== null) {
      out.push({ date: day.date, mood: eveningMood, source: "evening", morning: day.morning, evening: day.evening })
      continue
    }
    const morningMood = day.morning ? readNumber(day.morning, "morningMood") : null
    if (morningMood !== null) {
      out.push({ date: day.date, mood: morningMood, source: "morning", morning: day.morning, evening: day.evening })
    }
  }
  return out
}

export function mean(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}
