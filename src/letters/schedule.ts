import { isIsoDay, todayIso } from "../days"

export type PresetId = "tomorrow-morning" | "few-days" | "next-week" | "in-a-month"

export type OpenChoice = PresetId | { kind: "date"; date: string }

export const OPEN_PRESETS: readonly { id: PresetId; label: string }[] = [
  { id: "tomorrow-morning", label: "Tomorrow morning" },
  { id: "few-days", label: "In a few days" },
  { id: "next-week", label: "Next week" },
  { id: "in-a-month", label: "In a month" },
]

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

export type OpenAt = { opensAt: Date } | { error: string }

export function isDateChoice(choice: OpenChoice): choice is { kind: "date"; date: string } {
  return typeof choice !== "string"
}

function morningOf(year: number, monthIndex: number, day: number): Date {
  return new Date(year, monthIndex, day, 8, 0, 0, 0)
}

function tomorrowMorning(now: Date): Date {
  return morningOf(now.getFullYear(), now.getMonth(), now.getDate() + 1)
}

export function tomorrowDateValue(now: Date): string {
  const next = tomorrowMorning(now)
  return todayIso(next)
}

export function resolveOpenAt(choice: OpenChoice, now: Date): OpenAt {
  if (choice === "tomorrow-morning") return { opensAt: tomorrowMorning(now) }
  if (choice === "few-days") return { opensAt: new Date(now.getTime() + 72 * HOUR_MS) }
  if (choice === "next-week") return { opensAt: new Date(now.getTime() + 7 * DAY_MS) }
  if (choice === "in-a-month") return { opensAt: new Date(now.getTime() + 30 * DAY_MS) }

  if (!isIsoDay(choice.date)) return { error: "Choose a date." }
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(choice.date)
  if (!match) return { error: "Choose a date." }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const today = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate()
  const picked = year * 10000 + month * 100 + day
  if (picked <= today) return { error: "Choose a later day." }
  const opensAt = morningOf(year, month - 1, day)
  if (opensAt.getTime() <= now.getTime()) return { error: "Choose a later day." }
  return { opensAt }
}

export function formatWhen(date: Date): string {
  return date.toLocaleString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  })
}

export function describeChoice(choice: OpenChoice, now: Date): string {
  if (choice === "few-days") return "Opens about three days from now."
  if (choice === "next-week") return "Opens about a week from now."
  if (choice === "in-a-month") return "Opens about a month from now."
  const resolved = resolveOpenAt(choice, now)
  if ("error" in resolved) return resolved.error
  return `Opens ${formatWhen(resolved.opensAt)}.`
}
