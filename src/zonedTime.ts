// Civil time in an IANA zone. Europe/Berlin is the clock the invitation tests use.
// A spring-forward gap has no such minute; the due instant is the first real minute after it.
// A fall-back hour happens twice; the due instant is the earlier one.

import { isIsoDay } from "./days"

export interface ZonedClock {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
  weekday: number
  date: string
}

const WEEKDAYS: Readonly<Record<string, number>> = {
  Sun: 0,
  Sunday: 0,
  Mon: 1,
  Monday: 1,
  Tue: 2,
  Tuesday: 2,
  Wed: 3,
  Wednesday: 3,
  Thu: 4,
  Thursday: 4,
  Fri: 5,
  Friday: 5,
  Sat: 6,
  Saturday: 6,
}

const instantCache = new Map<string, Date | null>()
const formatters = new Map<string, Intl.DateTimeFormat>()

export function localTimeZone(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (typeof zone === "string" && zone.length > 0) return zone
  } catch {
    return "UTC"
  }
  return "UTC"
}

export function zonedClock(now: Date, timeZone: string): ZonedClock {
  const parts = formatter(timeZone).formatToParts(now)
  const year = numberPart(parts, "year")
  const month = numberPart(parts, "month")
  const day = numberPart(parts, "day")
  let hour = numberPart(parts, "hour")
  if (hour === 24) hour = 0
  const minute = numberPart(parts, "minute")
  const second = numberPart(parts, "second")
  const weekday = WEEKDAYS[textPart(parts, "weekday")]
  if (weekday === undefined || month < 1 || day < 1) throw new Error("Could not read the local time")
  const date = `${pad(year, 4)}-${pad(month, 2)}-${pad(day, 2)}`
  return { year, month, day, hour, minute, second, weekday, date }
}

// Calendar shift, independent of the host time zone and of DST.
export function shiftDate(iso: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match || !isIsoDay(iso)) return iso
  const utc = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days))
  return `${pad(utc.getUTCFullYear(), 4)}-${pad(utc.getUTCMonth() + 1, 2)}-${pad(utc.getUTCDate(), 2)}`
}

export function wallInstant(date: string, time: string, timeZone: string): Date | null {
  const key = `${timeZone}|${date}|${time}`
  const cached = instantCache.get(key)
  if (cached !== undefined) return cached
  const wall = parseWall(date, time)
  if (!wall) {
    instantCache.set(key, null)
    return null
  }
  try {
    const instant = computeWall(wall, timeZone)
    instantCache.set(key, instant)
    return instant
  } catch {
    return null
  }
}

interface Wall {
  year: number
  month: number
  day: number
  hour: number
  minute: number
}

function computeWall(wall: Wall, timeZone: string): Date | null {
  const matches = matchingInstants(wall, timeZone)
  if (matches.length > 0) return new Date(Math.min(...matches))
  const earliest = firstAtOrAfter(wall, timeZone)
  return earliest === null ? null : new Date(earliest)
}

function matchingInstants(wall: Wall, timeZone: string): number[] {
  const start = Date.UTC(wall.year, wall.month - 1, wall.day - 1, 0, 0, 0)
  const end = Date.UTC(wall.year, wall.month - 1, wall.day + 1, 23, 0, 0)
  const offsets = new Set<number>()
  for (let t = start; t <= end; t += 30 * 60 * 1000) offsets.add(offsetMinutes(t, timeZone))
  const desired = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, 0)
  const found: number[] = []
  for (const offset of offsets) {
    const utc = desired - offset * 60_000
    const clock = zonedClock(new Date(utc), timeZone)
    if (
      clock.year === wall.year &&
      clock.month === wall.month &&
      clock.day === wall.day &&
      clock.hour === wall.hour &&
      clock.minute === wall.minute
    ) {
      found.push(utc)
    }
  }
  return found
}

function firstAtOrAfter(wall: Wall, timeZone: string): number | null {
  const minutes = wall.hour * 60 + wall.minute
  let lo = Date.UTC(wall.year, wall.month - 1, wall.day - 1, 0, 0, 0)
  let hi = Date.UTC(wall.year, wall.month - 1, wall.day + 2, 0, 0, 0)
  let best: number | null = null
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2)
    if (isAtOrAfter(mid, wall, minutes, timeZone)) {
      best = mid
      hi = mid - 1
    } else {
      lo = mid + 1
    }
  }
  return best
}

function isAtOrAfter(utcMs: number, wall: Wall, minutes: number, timeZone: string): boolean {
  const clock = zonedClock(new Date(utcMs), timeZone)
  if (clock.year !== wall.year) return clock.year > wall.year
  if (clock.month !== wall.month) return clock.month > wall.month
  if (clock.day !== wall.day) return clock.day > wall.day
  return clock.hour * 60 + clock.minute >= minutes
}

function offsetMinutes(utcMs: number, timeZone: string): number {
  const clock = zonedClock(new Date(utcMs), timeZone)
  const asUtc = Date.UTC(clock.year, clock.month - 1, clock.day, clock.hour, clock.minute, clock.second)
  return Math.round((asUtc - utcMs) / 60_000)
}

function parseWall(date: string, time: string): Wall | null {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  const clock = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time)
  if (!day || !clock || !isIsoDay(date)) return null
  return {
    year: Number(day[1]),
    month: Number(day[2]),
    day: Number(day[3]),
    hour: Number(clock[1]),
    minute: Number(clock[2]),
  }
}

function formatter(timeZone: string): Intl.DateTimeFormat {
  const cached = formatters.get(timeZone)
  if (cached) return cached
  const created = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    hourCycle: "h23",
  })
  formatters.set(timeZone, created)
  return created
}

function textPart(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): string {
  for (const part of parts) {
    if (part.type === type) return part.value
  }
  return ""
}

function numberPart(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): number {
  const value = Number(textPart(parts, type))
  return Number.isFinite(value) ? value : 0
}

function pad(value: number, width: number): string {
  return String(value).padStart(width, "0")
}
