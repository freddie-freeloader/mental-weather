import type { DateRange } from "./days"
import {
  CLOCK_IDS,
  CORE_IDS,
  mean,
  mergeDays,
  moodReadings,
  readNumber,
  readText,
  type DayRecord,
  type MoodReading,
  type StoredDay,
  type TrackedQuestion,
} from "./readings"

export interface MoodPoint {
  date: string
  mood: number
  source: "evening" | "morning"
}

export interface DimensionAverage {
  id: string
  section: string
  label: string
  average: number
  count: number
  min: number | null
  max: number | null
}

export interface NotableDay {
  date: string
  mood: number
  note: string
}

export interface RecurringNote {
  id: string
  text: string
}

export interface SummaryModel {
  range: DateRange
  dayCount: number
  moodPoints: MoodPoint[]
  averages: DimensionAverage[]
  lighterDays: NotableDay[]
  heavierDays: NotableDay[]
  recurring: RecurringNote[]
}

const STOPWORDS: ReadonlySet<string> = new Set([
  "about", "after", "again", "also", "and", "anything", "around", "because", "been", "before",
  "being", "came", "come", "could", "day", "days", "did", "does", "doing", "down", "each",
  "else", "evening", "ever", "every", "feel", "feeling", "feels", "felt", "from", "have",
  "having", "here", "into", "just", "like", "made", "many", "more", "morning", "much", "note",
  "notes", "nothing", "only", "other", "over", "really", "same", "some", "something", "still",
  "than", "that", "them", "then", "there", "they", "this", "today", "under", "very", "want",
  "was", "were", "what", "when", "which", "while", "with", "would", "your",
])

export function buildSummary(input: {
  morning: StoredDay[]
  evening: StoredDay[]
  questions: TrackedQuestion[]
  range: DateRange
}): SummaryModel {
  const days = mergeDays(input.morning, input.evening, input.range)
  const readings = moodReadings(days)
  const notable = notableDays(readings)
  return {
    range: input.range,
    dayCount: days.length,
    moodPoints: readings.map((reading) => ({ date: reading.date, mood: reading.mood, source: reading.source })),
    averages: averagesFor(days, input.questions),
    lighterDays: notable.lighter,
    heavierDays: notable.heavier,
    recurring: recurringFor(days, input.questions),
  }
}

function averagesFor(days: DayRecord[], questions: TrackedQuestion[]): DimensionAverage[] {
  const out: DimensionAverage[] = []
  for (const question of questions) {
    if (question.type !== "slider" && question.type !== "number") continue
    const values = numbersFor(days, question)
    if (!worthAveraging(question, values)) continue
    out.push({
      id: question.id,
      section: question.section,
      label: question.label,
      average: mean(values),
      count: values.length,
      min: question.min,
      max: question.max,
    })
  }
  return out
}

function numbersFor(days: DayRecord[], question: TrackedQuestion): number[] {
  const values: number[] = []
  for (const day of days) {
    const source = question.when === "morning" ? day.morning : day.evening
    if (!source) continue
    const value = readNumber(source, question.id)
    if (value !== null) values.push(value)
  }
  return values
}

function worthAveraging(question: TrackedQuestion, values: number[]): boolean {
  if (values.length === 0) return false
  if (CORE_IDS.has(question.id)) return true
  return values.some((value) => value !== 0)
}

function notableDays(readings: MoodReading[]): { lighter: NotableDay[]; heavier: NotableDay[] } {
  if (readings.length < 2) return { lighter: [], heavier: [] }
  const moods = readings.map((reading) => reading.mood)
  const highest = Math.max(...moods)
  const lowest = Math.min(...moods)
  if (highest - lowest < 3) return { lighter: [], heavier: [] }
  const mid = mean(moods)
  const lighter = readings
    .filter((reading) => reading.mood >= 2 && reading.mood >= mid + 1.5)
    .sort(byMoodDescending)
    .slice(0, 3)
    .map(toNotable)
  const taken = new Set(lighter.map((day) => day.date))
  const heavier = readings
    .filter((reading) => reading.mood <= -1 && reading.mood <= mid - 1.5 && !taken.has(reading.date))
    .sort(byMoodAscending)
    .slice(0, 3)
    .map(toNotable)
  return { lighter, heavier }
}

function byMoodDescending(a: MoodReading, b: MoodReading): number {
  if (a.mood !== b.mood) return b.mood - a.mood
  return a.date < b.date ? -1 : 1
}

function byMoodAscending(a: MoodReading, b: MoodReading): number {
  if (a.mood !== b.mood) return a.mood - b.mood
  return a.date < b.date ? -1 : 1
}

function toNotable(reading: MoodReading): NotableDay {
  return { date: reading.date, mood: reading.mood, note: clipNote(dayNote(reading)) }
}

function dayNote(reading: MoodReading): string {
  const evening = reading.evening ? readText(reading.evening, "notes") : ""
  const morning = reading.morning ? readText(reading.morning, "otherSleepNotes") : ""
  if (evening && morning) return `${evening}\n${morning}`
  return evening || morning
}

function clipNote(note: string): string {
  const clean = note.trim()
  if (clean.length <= 400) return clean
  return `${clean.slice(0, 399).trimEnd()}…`
}

function recurringFor(days: DayRecord[], questions: TrackedQuestion[]): RecurringNote[] {
  const notes: RecurringNote[] = []
  for (const factor of factorNotes(days, questions)) notes.push(factor)
  const words = wordNote(days, questions)
  if (words) notes.push({ id: "words", text: words })
  const tags = tagNote(days, questions)
  if (tags) notes.push({ id: "tags", text: tags })
  return notes
}

function factorNotes(days: DayRecord[], questions: TrackedQuestion[]): RecurringNote[] {
  const notes: RecurringNote[] = []
  for (const question of questions) {
    if (question.type !== "slider") continue
    if (CLOCK_IDS.has(question.id)) continue
    if (question.id === "averageMood" || question.id === "morningMood") continue
    if (question.min === null || question.max === null) continue
    const values = numbersFor(days, question)
    if (values.length === 0 || values.every((value) => value === 0)) continue
    const higher = values.filter((value) => band(value, question.min, question.max) === "higher").length
    const lower = values.filter((value) => band(value, question.min, question.max) === "lower").length
    const side = chosenSide(higher, lower, values.length)
    if (!side) continue
    const count = side === "higher" ? higher : lower
    notes.push({
      id: `factor-${question.id}`,
      text: `${question.label} sat toward the ${side} side on ${count} of ${values.length} days.`,
    })
    if (notes.length >= 6) break
  }
  return notes
}

function band(value: number, min: number | null, max: number | null): "higher" | "lower" | null {
  if (min === null || max === null || !(max > min)) return null
  const span = max - min
  if (value >= min + span * 0.7) return "higher"
  if (value <= min + span * 0.3) return "lower"
  return null
}

function chosenSide(higher: number, lower: number, total: number): "higher" | "lower" | null {
  if (higher === lower) return null
  const count = Math.max(higher, lower)
  if (count < 2 || count * 3 < total) return null
  return higher > lower ? "higher" : "lower"
}

function wordNote(days: DayRecord[], questions: TrackedQuestion[]): string | null {
  const counts = new Map<string, number>()
  for (const day of days) {
    const seen = new Set<string>()
    for (const question of questions) {
      if (question.type !== "textarea" || isTagField(question)) continue
      const source = question.when === "morning" ? day.morning : day.evening
      if (!source) continue
      for (const token of tokens(readText(source, question.id))) seen.add(token)
    }
    for (const token of seen) counts.set(token, (counts.get(token) ?? 0) + 1)
  }
  const words = [...counts.entries()]
    .filter((entry) => entry[1] >= 2)
    .map((entry) => entry[0])
    .sort((a, b) => a.localeCompare(b))
    .slice(0, 6)
  if (words.length === 0) return null
  return `Words that come up more than once: ${words.join(", ")}.`
}

function tagNote(days: DayRecord[], questions: TrackedQuestion[]): string | null {
  const counts = new Map<string, number>()
  for (const day of days) {
    const seen = new Set<string>()
    for (const question of questions) {
      if (!isTagField(question)) continue
      const source = question.when === "morning" ? day.morning : day.evening
      if (!source) continue
      for (const tag of tagPieces(readText(source, question.id))) seen.add(tag)
    }
    for (const tag of seen) counts.set(tag, (counts.get(tag) ?? 0) + 1)
  }
  const tags = [...counts.entries()]
    .filter((entry) => entry[1] >= 2)
    .map((entry) => entry[0])
    .sort((a, b) => a.localeCompare(b))
    .slice(0, 6)
  if (tags.length === 0) return null
  return `Tags that come up more than once: ${tags.join(", ")}.`
}

function isTagField(question: TrackedQuestion): boolean {
  if (question.type !== "text" && question.type !== "textarea") return false
  return /tags?|factors?/i.test(`${question.id} ${question.label}`)
}

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((token) => token.length >= 4 && !STOPWORDS.has(token))
}

function tagPieces(text: string): string[] {
  return text
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter((part) => part.length > 0 && part.length <= 40)
}
