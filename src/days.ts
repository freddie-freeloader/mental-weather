export interface DateRange {
  start: string
  end: string
}

export function isIsoDay(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
}

export function todayIso(now: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function compareIso(a: string, b: string): number {
  if (a < b) return -1
  if (a > b) return 1
  return 0
}

export function addDays(iso: string, days: number): string {
  if (!isIsoDay(iso)) return iso
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return iso
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  date.setDate(date.getDate() + days)
  return todayIso(date)
}

export function lastFourWeeks(today: string): DateRange {
  return { start: addDays(today, -27), end: today }
}

export function resolveRange(mode: "four-weeks" | "since", since: string, today: string): DateRange {
  if (mode === "since" && isIsoDay(since) && isIsoDay(today) && compareIso(since, today) <= 0) {
    return { start: since, end: today }
  }
  return lastFourWeeks(today)
}

export function inRange(iso: string, range: DateRange): boolean {
  return isIsoDay(iso) && compareIso(iso, range.start) >= 0 && compareIso(iso, range.end) <= 0
}

export function formatShort(iso: string): string {
  if (!isIsoDay(iso)) return iso
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return iso
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  })
}

export function formatLong(iso: string): string {
  if (!isIsoDay(iso)) return iso
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) return iso
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export function formatOneDecimal(value: number): string {
  const rounded = Math.round(value * 10) / 10
  const normal = Object.is(rounded, -0) ? 0 : rounded
  const text = normal.toFixed(1)
  return text.endsWith(".0") ? text.slice(0, -2) : text
}
