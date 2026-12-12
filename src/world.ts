// A snapshot of everything the Elm UI draws. Side effects stay in the kernel.

import { analyzeSet, archetypeCopy, archetypeSetList, getArchetypeSet, previewArchetype } from "./archetypes"
import { loadCoffeeToday } from "./coffee"
import { checkInFlags } from "./checkin/snapshot"
import { formatLong, formatOneDecimal, formatShort, resolveRange, todayIso } from "./days"
import { buildInsights } from "./insights"
import {
  DEFAULT_INVITATION_MESSAGE,
  INVITATION_PRESETS,
  collectLoggedInstants,
  dueInvitations,
  loadInvitations,
} from "./invitations"
import { publishNotices } from "./invitationNotices"
import { isKept, listKept } from "./letters/kept"
import { describeChoice, formatWhen, tomorrowDateValue } from "./letters/schedule"
import { captureSnapshot, formatScore, type MoodSnapshot } from "./letters/snapshot"
import { loadLetterFile, openedLetters, readyLetters, sealedLetters } from "./letters/store"
import { lovedFromHash, lovedMoment, type LovedSeal } from "./letters/share"
import { listMedicationDays, loadSavedMedications, medicationDayHeading } from "./medications"
import { loadQuestionnaire, type Question } from "./questionnaire"
import { buildSummary, type DimensionAverage, type NotableDay } from "./summary"
import { loadSettings, listDays, loadToday } from "./storage"
import { loadCheckIns, loadTrackedQuestions } from "./tracked"
import { getGlassCount } from "./wasser"
import { ziggyLevel } from "./ziggy"
import { localTimeZone } from "./zonedTime"

export type VisitMode = "four-weeks" | "since"

export interface VisitChoice {
  mode: VisitMode
  since: string
}

const COFFEE_NOTES = [
  "No coffee yet.",
  "One cup. Easy does it.",
  "Two cups.",
  "Three cups.",
  "Four cups.",
  "Five cups. A full pot's worth.",
  "Six cups. Quite a few.",
  "Seven cups. Be gentle with the rest of the day.",
  "Eight cups. That is a lot of coffee.",
  "Nine cups. That is a lot of coffee.",
  "Ten cups. Be gentle with the rest of the day.",
]

const CHART_WIDTH = 640
const CHART_HEIGHT = 220
const PAD_LEFT = 36
const PAD_RIGHT = 16
const PAD_TOP = 16
const PAD_BOTTOM = 32

export function buildWorld(now: Date, visit: VisitChoice, install: boolean): Record<string, unknown> {
  const settings = loadSettings()
  const set = getArchetypeSet(settings.archetypeSet)
  const copy = archetypeCopy(set)
  const snap = captureSnapshot(now)
  const zone = localTimeZone()
  const invitations = loadInvitations()
  const logged = collectLoggedInstants(now)
  const due = dueInvitations(invitations, now, zone, logged)
  void publishNotices(invitations, due, now, zone, logged)
  const questionnaire = loadQuestionnaire()
  return {
    tomorrowDate: tomorrowDateValue(now),
    tomorrowSummary: describeChoice("tomorrow-morning", now),
    fewDays: describeChoice("few-days", now),
    nextWeek: describeChoice("next-week", now),
    inAMonth: describeChoice("in-a-month", now),
    canShare: typeof navigator.share === "function",
    snapshot: snap
      ? { kind: snap.kind, mood: snap.mood === null ? "not noted" : String(snap.mood), energy: snap.energy === null ? "not noted" : String(snap.energy) }
      : null,
    setId: set.id,
    sets: archetypeSetList.map((option) => ({ id: option.id, label: option.label, emoji: option.emoji })),
    animal: animalView(set, copy),
    history: historyView(set),
    coffee: coffeeView(now),
    wasser: wasserView(now),
    ziggy: ziggyView(),
    medication: medicationView(now),
    insights: insightsView(now),
    due: due.map((item) => ({ id: item.invitation.id, message: item.message })),
    presets: [...INVITATION_PRESETS],
    defaultMessage: DEFAULT_INVITATION_MESSAGE,
    editorNote: copy.editorNote,
    questions: {
      morning: questionnaire.morning.map(questionJson),
      evening: questionnaire.evening.map(questionJson),
    },
    invitations: {
      enabled: invitations.enabled,
      items: invitations.items.map((item) => ({
        id: item.id,
        time: item.time,
        days: item.days,
        message: item.message,
        enabled: item.enabled,
        notify: item.notify,
      })),
    },
    letters: lettersView(now),
    shared: sharedView(now),
    visit: visitView(now, visit),
    visitToday: todayIso(now),
    visitNote: readVisitNote(),
    morning: checkInFlags("morning", "Morning Check-In"),
    evening: checkInFlags("evening", "Evening Check-In"),
    install,
  }
}

export function shellFields(now: Date): { greeting: string; today: string; lede: string; labels: string[] } {
  const settings = loadSettings()
  const copy = archetypeCopy(getArchetypeSet(settings.archetypeSet))
  return {
    greeting: greetingText(now),
    today: todayLabel(now),
    lede: copy.headerSubtitle,
    labels: sectionLabels(copy.tabLabel),
  }
}

function greetingText(now: Date): string {
  const hour = now.getHours()
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

function todayLabel(now: Date): string {
  return now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })
}

function sectionLabels(archetypeTab: string): string[] {
  return [
    "Morning Check-In",
    "Evening Check-In",
    archetypeTab,
    "History",
    "Coffee",
    "Wasser",
    "Ziggy",
    "Medication",
    "Customize",
    "For a visit",
    "Noticing",
    "Letters",
  ]
}

function animalView(
  set: ReturnType<typeof getArchetypeSet>,
  copy: ReturnType<typeof archetypeCopy>,
): Record<string, unknown> {
  const evening = recordOf(loadToday<unknown>("evening"))
  const saved = evening ? analyzeSet(evening, set) : null
  return {
    placeholder: copy.placeholder,
    previewLabel: copy.previewLabel,
    cardTitle: copy.cardTitle,
    items: set.items.map((_item, index) => {
      const analysis = previewArchetype(set, index)
      return {
        emoji: analysis.archetype.emoji,
        name: analysis.archetype.name,
        message: analysis.archetype.message,
        description: analysis.archetype.description,
        energy: analysis.energyScore.toFixed(1),
        mood: analysis.moodScore.toFixed(1),
        cognitive: analysis.cognitiveScore.toFixed(1),
        social: analysis.socialScore.toFixed(1),
        anxiety: analysis.anxietyScore.toFixed(1),
      }
    }),
    saved: saved
      ? {
          emoji: saved.archetype.emoji,
          name: saved.archetype.name,
          message: saved.archetype.message,
          description: saved.archetype.description,
          energy: saved.energyScore.toFixed(1),
          mood: saved.moodScore.toFixed(1),
          cognitive: saved.cognitiveScore.toFixed(1),
          social: saved.socialScore.toFixed(1),
          anxiety: saved.anxietyScore.toFixed(1),
          noted: `Noted ${new Date(saved.timestamp).toLocaleString()}`,
        }
      : null,
  }
}

function historyView(set: ReturnType<typeof getArchetypeSet>): Record<string, unknown>[] {
  return listDays<unknown>("evening").map((day) => {
    const analysis = analyzeSet(recordOf(day.data) ?? {}, set)
    return {
      dateLabel: historyDate(day.date),
      emoji: analysis.archetype.emoji,
      name: analysis.archetype.name,
      energy: analysis.energyScore,
      mood: analysis.moodScore,
      cognitive: analysis.cognitiveScore,
      social: analysis.socialScore,
      anxiety: analysis.anxietyScore,
    }
  })
}

function historyDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number)
  if (year === undefined || month === undefined || day === undefined) return date
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  })
}

function coffeeView(now: Date): Record<string, unknown> {
  const events = loadCoffeeToday(now).events
  const cups = Math.max(0, Math.min(10, events.length))
  const note = COFFEE_NOTES[cups] ?? COFFEE_NOTES[0] ?? ""
  return {
    cups,
    note,
    warning: cups >= 8 ? "That is a lot of coffee." : cups >= 6 ? "Quite a few cups today." : "",
    events: [...events].reverse().map((stamp) => `☕ ${clock(stamp)}`),
  }
}

function wasserView(now: Date): Record<string, unknown> {
  const glasses = Math.max(0, Math.min(20, getGlassCount(now)))
  return { glasses, note: wasserNote(glasses) }
}

function wasserNote(glasses: number): string {
  if (glasses <= 0) return "No glasses yet. Mark one whenever you drink."
  if (glasses >= 20) return "Twenty glasses. That is plenty for today."
  if (glasses === 1) return "One glass noted."
  return `${glasses} glasses noted.`
}

function ziggyView(): Record<string, unknown> | null {
  const reading = ziggyLevel(recordOf(loadToday<unknown>("morning")), recordOf(loadToday<unknown>("evening")))
  if (!reading) return null
  return { level: reading.level, message: reading.message }
}

function medicationView(now: Date): Record<string, unknown> {
  const today = todayIso(now)
  return {
    today,
    saved: loadSavedMedications().map((item) => ({ id: item.id, name: item.name, dose: item.dose })),
    days: listMedicationDays().map((day) => ({
      date: day.date,
      heading: medicationDayHeading(day.date, today),
      entries: day.entries.map((entry) => ({
        id: entry.id,
        name: entry.name,
        dose: entry.dose,
        note: entry.note,
        time: logTime(entry.takenAt),
        takenAt: entry.takenAt,
      })),
    })),
  }
}

function insightsView(now: Date): Record<string, unknown> {
  const entries = loadCheckIns()
  const report = buildInsights({
    morning: entries.morning,
    evening: entries.evening,
    questions: loadTrackedQuestions(),
    today: todayIso(now),
  })
  return {
    status: report.status,
    message: report.message,
    items: report.insights.map((insight) => ({ id: insight.id, text: insight.text })),
  }
}

function lettersView(now: Date): Record<string, unknown> {
  const file = loadLetterFile()
  const nowMs = now.getTime()
  const ready = readyLetters(file, now)
  const first = ready[0]
  const today = captureSnapshot(now)
  return {
    sealed: sealedLetters(file).map((letter) => {
      const opens = Date.parse(letter.opensAt)
      const open = Number.isFinite(opens) && opens <= nowMs
      return {
        id: letter.id,
        ready: open,
        eyebrow: open ? "Waiting" : "Sealed",
        heading: `Opens ${whenLabel(letter.opensAt)}`,
        hasSnapshot: letter.hasSnapshot,
      }
    }),
    opened: openedLetters(file).map((letter) => ({
      id: letter.id,
      openedLabel: whenLabel(letter.openedAt),
      preview: letter.body.split("\n")[0] ?? "",
      writtenLabel: `Written ${whenLabel(letter.writtenAt)}`,
      body: letter.body,
      showCompare: letter.snapshot !== null || today !== null,
      then: columnOf(letter.snapshot),
      today: columnOf(today),
    })),
    waiting: first ? { many: ready.length > 1, firstId: first.id } : null,
    kept: listKept().map((letter) => ({
      key: letter.key,
      label: `${letter.to ? `For ${letter.to}` : "A letter"} · ${whenLabel(letter.opensAt)}`,
      to: letter.to ?? "",
      opensAt: letter.opensAt,
      tlock: letter.tlock,
    })),
  }
}

function sharedView(now: Date): Record<string, unknown> | null {
  return lovedView(lovedFromHash(window.location.hash), now)
}

export function lovedView(letter: LovedSeal | null, now: Date): Record<string, unknown> | null {
  if (!letter) return null
  const opensAtMs = Date.parse(letter.opensAt)
  return {
    to: letter.to ?? "",
    opensAt: letter.opensAt,
    tlock: letter.tlock,
    day: Number.isNaN(opensAtMs) ? letter.opensAt : formatWhen(new Date(opensAtMs)),
    waiting: lovedMoment(opensAtMs, now.getTime()) === "waiting",
    kept: isKept(letter.tlock),
  }
}

function visitView(now: Date, visit: VisitChoice): Record<string, unknown> {
  const today = todayIso(now)
  const entries = loadCheckIns()
  const model = buildSummary({
    morning: entries.morning,
    evening: entries.evening,
    questions: loadTrackedQuestions(),
    range: resolveRange(visit.mode, visit.since, today),
  })
  const chart = chartOf(model.moodPoints)
  return {
    rangeLabel: `${formatLong(model.range.start)} – ${formatLong(model.range.end)}`,
    dayCount: model.dayCount,
    noMood: model.moodPoints.length === 0,
    chart,
    groups: averageGroups(model.averages),
    showNotable: model.moodPoints.length > 1,
    notableEmpty: model.lighterDays.length === 0 && model.heavierDays.length === 0,
    lighter: model.lighterDays.map(notableJson),
    heavier: model.heavierDays.map(notableJson),
    recurring: model.recurring.map((note) => note.text),
  }
}

function notableJson(day: NotableDay): { title: string; note: string } {
  return {
    title: `${formatLong(day.date)} · mood ${formatOneDecimal(day.mood)}`,
    note: day.note || "No note that day.",
  }
}

function averageGroups(items: DimensionAverage[]): { section: string; lines: string[] }[] {
  const groups: { section: string; lines: string[] }[] = []
  for (const item of items) {
    const line = averageSentence(item)
    const last = groups[groups.length - 1]
    if (last && last.section === item.section) last.lines.push(line)
    else groups.push({ section: item.section, lines: [line] })
  }
  return groups
}

function averageSentence(item: DimensionAverage): string {
  const value = formatOneDecimal(item.average)
  const days = item.count === 1 ? "1 day" : `${item.count} days`
  if (item.min === null || item.max === null) return `${item.label} sat around ${value}, across ${days}.`
  return `${item.label} sat around ${value}, across ${days}. The scale runs from ${formatOneDecimal(item.min)} to ${formatOneDecimal(item.max)}.`
}

function chartOf(points: { date: string; mood: number; source: "evening" | "morning" }[]): Record<string, unknown> | null {
  const first = points[0]
  const last = points[points.length - 1]
  if (!first || !last) return null
  const moods = points.map((point) => point.mood)
  const minY = Math.min(-5, ...moods)
  const maxY = Math.max(5, ...moods)
  const span = maxY - minY || 1
  const xFor = (index: number): number => {
    if (points.length === 1) return (PAD_LEFT + CHART_WIDTH - PAD_RIGHT) / 2
    return PAD_LEFT + (index * (CHART_WIDTH - PAD_LEFT - PAD_RIGHT)) / (points.length - 1)
  }
  const yFor = (mood: number): number => PAD_TOP + (1 - (mood - minY) / span) * (CHART_HEIGHT - PAD_TOP - PAD_BOTTOM)
  const morning = points.some((point) => point.source === "morning")
  const evening = points.some((point) => point.source === "evening")
  const indexes = tickIndexes(points.length)
  return {
    label: `Mood over time, ${points.length} days, from ${formatShort(first.date)} to ${formatShort(last.date)}`,
    line: points.map((point, index) => `${xFor(index).toFixed(1)},${yFor(point.mood).toFixed(1)}`).join(" "),
    ticks: [maxY, 0, minY].map((tick) => ({ y: yFor(tick), text: String(tick), strong: tick === 0 })),
    circles: points.map((point, index) => ({ x: xFor(index), y: yFor(point.mood), morning: point.source === "morning" })),
    xlabels: indexes.flatMap((index) => {
      const point = points[index]
      if (!point) return []
      return [{ x: xFor(index), text: formatShort(point.date) }]
    }),
    caption: `Each point is that day's mood.${evening ? " Evening mood is used when it was written down." : ""}${morning ? " An open dot is a morning mood, used when there was no evening note." : ""}`,
  }
}

function tickIndexes(count: number): number[] {
  if (count <= 1) return [0]
  if (count === 2) return [0, 1]
  return [0, Math.floor((count - 1) / 2), count - 1]
}

function columnOf(snapshot: MoodSnapshot | null): Record<string, unknown> | null {
  if (!snapshot) return null
  const name = snapshot.archetypeName ? `${snapshot.archetypeEmoji} ${snapshot.archetypeName}`.trim() : ""
  return {
    meta: `${snapshot.kind === "evening" ? "Evening" : "Morning"} · ${formatLong(snapshot.date)}`,
    name,
    mood: `Mood ${formatScore(snapshot.mood)}`,
    energy: `Energy ${formatScore(snapshot.energy)}`,
    note: snapshot.note,
  }
}

function questionJson(question: Question): Record<string, unknown> {
  return {
    id: question.id,
    section: question.section,
    label: question.label,
    type: question.type,
    min: question.min ?? null,
    max: question.max ?? null,
    step: question.step ?? null,
    placeholder: question.placeholder ?? "",
    builtin: question.builtin === true,
    hidden: question.hidden === true,
  }
}

function whenLabel(iso: string): string {
  const parsed = Date.parse(iso)
  if (Number.isNaN(parsed)) return "a later day"
  return formatWhen(new Date(parsed))
}

function clock(iso: string): string {
  const when = new Date(iso)
  if (Number.isNaN(when.getTime())) return ""
  return when.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
}

function logTime(iso: string): string {
  const when = new Date(iso)
  if (Number.isNaN(when.getTime())) return ""
  return when.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
}

function readVisitNote(): string {
  try {
    return localStorage.getItem("ophelia-pansies-visit-note") ?? ""
  } catch {
    return ""
  }
}

function recordOf(value: unknown): Record<string, unknown> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null
  const out: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value)) out[key] = entry
  return out
}
