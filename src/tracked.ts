import { loadQuestionnaire, MEDICATION_TOKEN, type Questionnaire, type Question } from "./questionnaire"
import { listDays, loadSettings } from "./storage"
import { type StoredDay, type TrackedQuestion } from "./readings"

export function questionsFrom(questionnaire: Questionnaire, medicationName: string): TrackedQuestion[] {
  const name = medicationName.trim() || "Medication"
  return [...mapKind("morning", questionnaire.morning, name), ...mapKind("evening", questionnaire.evening, name)]
}

function mapKind(when: "morning" | "evening", list: Question[], medicationName: string): TrackedQuestion[] {
  const out: TrackedQuestion[] = []
  for (const question of list) {
    if (question.hidden) continue
    out.push({
      id: question.id,
      section: question.section,
      label: question.label.replaceAll(MEDICATION_TOKEN, medicationName),
      when,
      type: question.type,
      min: typeof question.min === "number" ? question.min : null,
      max: typeof question.max === "number" ? question.max : null,
    })
  }
  return out
}

export function loadTrackedQuestions(): TrackedQuestion[] {
  return questionsFrom(loadQuestionnaire(), loadSettings().medicationName)
}

export function loadCheckIns(): { morning: StoredDay[]; evening: StoredDay[] } {
  return { morning: stored("morning"), evening: stored("evening") }
}

function stored(kind: "morning" | "evening"): StoredDay[] {
  return listDays<unknown>(kind).map((entry) => ({ date: entry.date, values: recordOf(entry.data) }))
}

function recordOf(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {}
  const out: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(value)) out[key] = entry
  return out
}
