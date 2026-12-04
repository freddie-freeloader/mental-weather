import { MEDICATION_TOKEN, visibleQuestions, loadQuestionnaire, type Question, type QuestionType } from "../questionnaire"
import { DEFAULT_SETTINGS, loadSettings, loadToday, type CheckInKind } from "../storage"

export interface CheckInField {
  id: string
  section: string
  label: string
  kind: QuestionType
  min: number
  max: number
  step: number
  hasMax: boolean
  placeholder: string
  value: string
}

export interface CheckInFlags {
  title: string
  notice: string
  medicationToken: string
  medicationFallback: string
  questions: CheckInField[]
}

export function checkInFlags(kind: CheckInKind, title: string): CheckInFlags {
  const questions = visibleQuestions(loadQuestionnaire()[kind])
  const existing = loadToday<Record<string, unknown>>(kind)
  const settings = loadSettings()
  return {
    title,
    notice: existing ? "Loaded existing report for today" : "",
    medicationToken: MEDICATION_TOKEN,
    medicationFallback: DEFAULT_SETTINGS.medicationName,
    questions: questions.map((question) => fieldFor(question, existing, settings.medicationName)),
  }
}

function fieldFor(question: Question, existing: Record<string, unknown> | null, medicationName: string): CheckInField {
  return {
    id: question.id,
    section: question.section,
    label: question.label,
    kind: question.type,
    min: question.min ?? 0,
    max: question.type === "slider" ? (question.max ?? 4) : (question.max ?? 0),
    step: question.step ?? 1,
    hasMax: question.type === "slider" || question.max !== undefined,
    placeholder: question.placeholder ?? "",
    value: fieldValue(question, existing, medicationName),
  }
}

function fieldValue(question: Question, existing: Record<string, unknown> | null, medicationName: string): string {
  const known = existing !== null && question.id in existing ? existing[question.id] : undefined
  if (question.type === "text" || question.type === "textarea") {
    if (question.id === "medicationName" && (typeof known !== "string" || known === "")) return medicationName
    return typeof known === "string" ? known : ""
  }
  if (typeof known === "number" && Number.isFinite(known)) return String(known)
  return String(numericDefault(question))
}

function numericDefault(question: Question): number {
  if (question.type === "slider") return Math.max(question.min ?? 0, Math.min(question.max ?? 0, 0))
  return 0
}
