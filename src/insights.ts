import { addDays, compareIso, isIsoDay } from "./days"
import {
  CLOCK_IDS,
  mean,
  mergeDays,
  moodReadings,
  readNumber,
  type DayRecord,
  type MoodReading,
  type StoredDay,
  type TrackedQuestion,
} from "./readings"

export const MIN_MOOD_DAYS = 6

export const NOT_ENOUGH_MESSAGE = "There isn't enough here yet to notice a pattern. It can wait."
export const QUIET_MESSAGE = "Nothing stands out from these check-ins. They can simply stay as they are."
export const READY_MESSAGE = "A few soft guesses from these check-ins. They can be wrong."

export interface Insight {
  id: string
  text: string
}

export interface InsightReport {
  status: "not-enough" | "quiet" | "ready"
  message: string
  insights: Insight[]
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

export function buildInsights(input: {
  morning: StoredDay[]
  evening: StoredDay[]
  questions: TrackedQuestion[]
  today: string
}): InsightReport {
  const days = mergeDays(input.morning, input.evening, null)
  const readings = moodReadings(days)
  if (readings.length < MIN_MOOD_DAYS) {
    return { status: "not-enough", message: NOT_ENOUGH_MESSAGE, insights: [] }
  }
  const insights = collect(readings, days, input.questions, input.today)
  if (insights.length === 0) return { status: "quiet", message: QUIET_MESSAGE, insights: [] }
  return { status: "ready", message: READY_MESSAGE, insights }
}

function collect(readings: MoodReading[], days: DayRecord[], questions: TrackedQuestion[], today: string): Insight[] {
  const found: Insight[] = []
  const week = weekInsight(readings, today)
  const time = timeInsight(days)
  if (week) found.push(week)
  if (time) found.push(time)
  found.push(...weekdayInsights(readings))
  found.push(...accompanyInsights(readings, questions))
  return found.slice(0, 4)
}

function weekInsight(readings: MoodReading[], today: string): Insight | null {
  if (!isIsoDay(today)) return null
  const recent = readings.filter((reading) => inWindow(reading.date, addDays(today, -6), today))
  const prior = readings.filter((reading) => inWindow(reading.date, addDays(today, -13), addDays(today, -7)))
  if (recent.length < 3 || prior.length < 3) return null
  const diff = mean(recent.map((reading) => reading.mood)) - mean(prior.map((reading) => reading.mood))
  if (diff >= 1) return { id: "week", text: "This past week seems a little lighter than the week before." }
  if (diff <= -1) return { id: "week", text: "This past week seems a little heavier than the week before." }
  return null
}

function inWindow(date: string, start: string, end: string): boolean {
  return compareIso(date, start) >= 0 && compareIso(date, end) <= 0
}

function timeInsight(days: DayRecord[]): Insight | null {
  const deltas: number[] = []
  for (const day of days) {
    if (!day.morning || !day.evening) continue
    const morning = readNumber(day.morning, "morningMood")
    const evening = readNumber(day.evening, "averageMood")
    if (morning === null || evening === null) continue
    deltas.push(evening - morning)
  }
  if (deltas.length < 6) return null
  const diff = mean(deltas)
  if (diff >= 1) return { id: "time-of-day", text: "Evenings often seem a little lighter than mornings." }
  if (diff <= -1) return { id: "time-of-day", text: "Mornings often seem a little lighter than evenings." }
  return null
}

function weekdayInsights(readings: MoodReading[]): Insight[] {
  if (readings.length < 8) return []
  const groups = new Map<number, number[]>()
  for (const reading of readings) {
    const index = weekdayIndex(reading.date)
    if (index === null) continue
    const list = groups.get(index) ?? []
    list.push(reading.mood)
    groups.set(index, list)
  }
  let lighter: { index: number; gap: number } | null = null
  let heavier: { index: number; gap: number } | null = null
  for (const [index, values] of groups) {
    if (values.length < 3) continue
    const others: number[] = []
    for (const [otherIndex, otherValues] of groups) {
      if (otherIndex !== index) others.push(...otherValues)
    }
    if (others.length < 3) continue
    const gap = mean(values) - mean(others)
    if (gap >= 1.25 && (lighter === null || gap > lighter.gap)) lighter = { index, gap }
    if (gap <= -1.25 && (heavier === null || gap < heavier.gap)) heavier = { index, gap }
  }
  const insights: Insight[] = []
  if (heavier) {
    const name = weekdayName(heavier.index)
    insights.push({ id: "weekday-heavier", text: `${name}s often seem a little heavier than your other days.` })
  }
  if (lighter) {
    const name = weekdayName(lighter.index)
    insights.push({ id: "weekday-lighter", text: `${name}s often seem a little lighter than your other days.` })
  }
  return insights
}

function weekdayIndex(iso: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return null
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getDay()
}

function weekdayName(index: number): string {
  return WEEKDAYS[index] ?? "Day"
}

function accompanyInsights(readings: MoodReading[], questions: TrackedQuestion[]): Insight[] {
  if (readings.length < 10) return []
  const mid = mean(readings.map((reading) => reading.mood))
  const lighter = readings.filter((reading) => reading.mood >= mid + 1)
  const heavier = readings.filter((reading) => reading.mood <= mid - 1)
  if (lighter.length < 3 || heavier.length < 3) return []
  const candidates: { gap: number; order: number; text: string }[] = []
  questions.forEach((question, order) => {
    if (question.type !== "slider" && question.type !== "number") return
    if (question.id === "averageMood" || question.id === "morningMood") return
    if (CLOCK_IDS.has(question.id)) return
    const lightValues = valuesOn(lighter, question)
    const heavyValues = valuesOn(heavier, question)
    if (lightValues.length < 3 || heavyValues.length < 3) return
    const gap = mean(lightValues) - mean(heavyValues)
    if (Math.abs(gap) < 1.5) return
    const direction = gap > 0 ? "higher" : "lower"
    candidates.push({
      gap: Math.abs(gap),
      order,
      text: `On lighter days, ${soften(question.label)} often seems a little ${direction}.`,
    })
  })
  candidates.sort((a, b) => (b.gap === a.gap ? a.order - b.order : b.gap - a.gap))
  return candidates.slice(0, 2).map((candidate, index) => ({ id: `alongside-${index}`, text: candidate.text }))
}

function valuesOn(readings: MoodReading[], question: TrackedQuestion): number[] {
  const values: number[] = []
  for (const reading of readings) {
    const source = question.when === "morning" ? reading.morning : reading.evening
    if (!source) continue
    const value = readNumber(source, question.id)
    if (value !== null) values.push(value)
  }
  return values
}

function soften(label: string): string {
  const trimmed = label.trim()
  if (!trimmed) return trimmed
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1)
}
