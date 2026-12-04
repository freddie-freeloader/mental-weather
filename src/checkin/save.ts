import { rememberNote } from "../invitations"
import { loadQuestionnaire, visibleQuestions, type QuestionType } from "../questionnaire"
import { DEFAULT_SETTINGS, loadToday, saveSettings, saveToday, type CheckInKind } from "../storage"

export interface CheckInAnswer {
  id: string
  value: string
}

export type CheckInValues = Record<string, string | number>

export interface SaveResult {
  ok: boolean
  message: string
  values: CheckInValues | null
}

export function saveCheckIn(kind: CheckInKind, title: string, answers: CheckInAnswer[]): SaveResult {
  try {
    const existing = loadToday<Record<string, unknown>>(kind)
    const values = interpret(kind, answers)
    if (typeof values.medicationName === "string") {
      values.medicationName = values.medicationName.trim() || DEFAULT_SETTINGS.medicationName
      saveSettings({ medicationName: values.medicationName })
    }
    const kept = existing ?? {}
    saveToday(kind, { ...kept, ...values })
    rememberNote(new Date())
    return { ok: true, message: `${title} saved`, values }
  } catch (error) {
    console.error("Submission error:", error)
    return { ok: false, message: `Failed to save ${title.toLowerCase()}`, values: null }
  }
}

function interpret(kind: CheckInKind, answers: CheckInAnswer[]): CheckInValues {
  const questions = visibleQuestions(loadQuestionnaire()[kind])
  const kinds = new Map<string, QuestionType>()
  for (const question of questions) kinds.set(question.id, question.type)
  const out: CheckInValues = {}
  for (const answer of answers) {
    const type = kinds.get(answer.id)
    if (type === undefined) continue
    if (type === "text" || type === "textarea") {
      out[answer.id] = answer.value
    } else {
      const number = Number(answer.value)
      out[answer.id] = Number.isFinite(number) ? number : 0
    }
  }
  return out
}
