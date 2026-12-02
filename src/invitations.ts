// Optional gentle check-in invitations. Off until someone turns them on.
// No streaks, no missed-day counts. A let-go lasts for that local day.
// A snooze hides the same invitation until the clock catches up.

import { loadCoffeeToday } from "./coffee"
import { isIsoDay } from "./days"
import { isDangerousKey, MAX_DATA_SIZE, safeGetItem, safeRemoveItem, safeSetItem, validateVersionedData } from "./security"
import { readTimestampField } from "./timestamps"
import { loadWasserToday } from "./wasser"
import { localTimeZone, shiftDate, wallInstant, zonedClock, type ZonedClock } from "./zonedTime"

export const INVITATIONS_KEY = "mental-weather:invitations"
export const INVITATIONS_PART_PREFIX = "mental-weather:invitations_part_"
export const INVITATIONS_EVENT = "pansies-invitations"
export const NOTED_EVENT = "pansies-noted"

const NOTED_KEY = "mental-weather:noted"
const VERSION = "1.0.0"
const MAX_NOTES = 200
const NOTE_WINDOW_MS = 72 * 60 * 60 * 1000
const MAX_PARTS = 500
const MAX_MESSAGE = 400

export const SNOOZE_MS = 60 * 60 * 1000
// A snooze that crosses midnight stays a little while, then leaves without asking again.
const SNOOZE_RETURN_MS = 3 * 60 * 60 * 1000

export const DEFAULT_INVITATION_MESSAGE = "Pansies is here if you'd like to jot something down 🌸"

export const INVITATION_PRESETS: readonly string[] = [
  DEFAULT_INVITATION_MESSAGE,
  "A quiet moment is here, if you want it.",
  "Nothing is asked of you. A few words are welcome, if they feel easy.",
  "If it feels okay, you could leave a small note.",
]

export interface Invitation {
  id: string
  time: string
  days: number[]
  message: string
  enabled: boolean
  notify: boolean
}

export interface QuietMark {
  letGoOn: string
  snoozeUntil: string
  lastNotifiedAt: string
}

export interface InvitationsConfig {
  enabled: boolean
  items: Invitation[]
  quiet: Record<string, QuietMark>
}

export interface DueInvitation {
  invitation: Invitation
  dueAt: Date
  message: string
}

export interface ScheduledNotice {
  id: string
  at: Date
  message: string
  tag: string
}

export function isInvitationsStorageKey(key: string): boolean {
  return key === INVITATIONS_KEY || key.startsWith(INVITATIONS_PART_PREFIX)
}

export function defaultInvitations(): InvitationsConfig {
  return { enabled: false, items: [], quiet: {} }
}

export function invitationMessage(invitation: Invitation): string {
  const text = invitation.message.trim()
  return text.length > 0 ? text : DEFAULT_INVITATION_MESSAGE
}

export function createInvitation(): Invitation {
  return {
    id: newId(),
    time: "09:00",
    days: [0, 1, 2, 3, 4, 5, 6],
    message: "",
    enabled: true,
    notify: false,
  }
}

export function loadInvitations(): InvitationsConfig {
  try {
    const versioned = validateVersionedData<unknown>(safeGetItem(INVITATIONS_KEY))
    if (!versioned) return defaultInvitations()
    const parts = partsCount(versioned.data)
    if (parts > 0) {
      const enabled = readBool(field(versioned.data, "enabled"), false)
      return configFromRecords(enabled, loadParts(readGeneration(versioned.data), parts))
    }
    return sanitizeInvitations(versioned.data)
  } catch (error) {
    console.error("Failed to load invitations", error)
    return defaultInvitations()
  }
}

// Keeps quiet marks already stored, so an open editor cannot wipe a newer snooze or notice.
export function saveInvitationList(enabled: boolean, items: Invitation[]): boolean {
  const stored = loadInvitations()
  return saveInvitations({ enabled, items, quiet: onlyKnown(stored.quiet, items) })
}

export function saveInvitations(input: unknown): boolean {
  const clean = sanitizeInvitations(input)
  const inline = { version: VERSION, data: { enabled: clean.enabled, items: clean.items, quiet: clean.quiet } }
  if (JSON.stringify(inline).length <= MAX_DATA_SIZE) {
    if (!safeSetItem(INVITATIONS_KEY, inline)) return false
    removePartKeys()
    announce(INVITATIONS_EVENT)
    return true
  }
  const records: StoredRecord[] = clean.items.map((item) => ({
    item,
    quiet: clean.quiet[item.id] ?? emptyQuiet(),
  }))
  if (!saveChunked(clean.enabled, packRecords(records))) return false
  announce(INVITATIONS_EVENT)
  return true
}

export function exportableInvitations(): InvitationsConfig | null {
  try {
    if (!safeGetItem(INVITATIONS_KEY)) return null
  } catch {
    return null
  }
  return loadInvitations()
}

export function sanitizeInvitations(input: unknown): InvitationsConfig {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return defaultInvitations()
  const enabled = readBool(field(input, "enabled"), false)
  const items = readItems(field(input, "items"))
  const quiet = onlyKnown(readQuiet(field(input, "quiet")), items)
  return { enabled, items, quiet }
}

export function snoozeInvitation(id: string, until: Date): void {
  const config = loadInvitations()
  const previous = config.quiet[id] ?? emptyQuiet()
  const quiet = { ...config.quiet, [id]: { ...previous, snoozeUntil: until.toISOString() } }
  saveInvitations({ ...config, quiet })
}

export function letGoInvitation(id: string, localDate: string): void {
  if (!isIsoDay(localDate)) return
  const config = loadInvitations()
  const previous = config.quiet[id] ?? emptyQuiet()
  const quiet = {
    ...config.quiet,
    [id]: { ...previous, letGoOn: localDate, snoozeUntil: "" },
  }
  saveInvitations({ ...config, quiet })
}

export function markNotified(ids: readonly string[], at: Date): void {
  if (ids.length === 0 || Number.isNaN(at.getTime())) return
  const config = loadInvitations()
  const quiet = { ...config.quiet }
  for (const id of ids) {
    const previous = quiet[id] ?? emptyQuiet()
    quiet[id] = { ...previous, lastNotifiedAt: at.toISOString() }
  }
  saveInvitations({ ...config, quiet })
}

export function rememberNote(at: Date = new Date()): void {
  const time = at.getTime()
  if (Number.isNaN(time)) return
  const cutoff = time - NOTE_WINDOW_MS
  const kept = loadNotedStamps().filter((stamp) => {
    const parsed = Date.parse(stamp)
    return !Number.isNaN(parsed) && parsed >= cutoff
  })
  kept.push(at.toISOString())
  safeSetItem(NOTED_KEY, { version: VERSION, data: { times: kept.slice(-MAX_NOTES) } })
  announceNoted()
}

export function announceNoted(): void {
  announce(NOTED_EVENT)
}

export function collectLoggedInstants(now = new Date()): Date[] {
  const earlier = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12, 0, 0)
  const stamps: string[] = []
  const seen = new Set<string>()
  const push = (stamp: string) => {
    if (seen.has(stamp)) return
    seen.add(stamp)
    stamps.push(stamp)
  }
  try {
    for (const stamp of loadCoffeeToday(now).events) push(stamp)
    for (const stamp of loadCoffeeToday(earlier).events) push(stamp)
    for (const stamp of loadWasserToday(now).glasses) push(stamp)
    for (const stamp of loadWasserToday(earlier).glasses) push(stamp)
  } catch (error) {
    console.error("Failed to read logged times", error)
  }
  for (const stamp of loadNotedStamps()) push(stamp)
  const instants: Date[] = []
  for (const stamp of stamps) {
    const parsed = Date.parse(stamp)
    if (Number.isNaN(parsed)) continue
    instants.push(new Date(parsed))
  }
  return instants
}

export function dueInvitations(
  config: InvitationsConfig,
  now: Date,
  timeZone: string,
  loggedAt: readonly Date[],
): DueInvitation[] {
  if (!config.enabled || Number.isNaN(now.getTime())) return []
  let clock: ZonedClock
  try {
    clock = zonedClock(now, timeZone)
  } catch {
    return []
  }
  const due: DueInvitation[] = []
  for (const invitation of config.items) {
    const dueAt = dueOccurrence(invitation, config.quiet[invitation.id], clock, now, timeZone, loggedAt)
    if (!dueAt) continue
    due.push({ invitation, dueAt, message: invitationMessage(invitation) })
  }
  due.sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime() || a.invitation.id.localeCompare(b.invitation.id))
  return due
}

export function shouldNotify(mark: QuietMark | undefined, dueAt: Date, now: Date): boolean {
  const last = mark ? Date.parse(mark.lastNotifiedAt) : Number.NaN
  if (Number.isNaN(last)) return true
  const snooze = mark ? Date.parse(mark.snoozeUntil) : Number.NaN
  const threshold = !Number.isNaN(snooze) && snooze > dueAt.getTime() ? snooze : dueAt.getTime()
  return last < threshold && now.getTime() >= threshold
}

export function noticesToSend(config: InvitationsConfig, due: readonly DueInvitation[], now: Date): DueInvitation[] {
  if (!config.enabled) return []
  return due.filter((item) => {
    if (!item.invitation.notify || !item.invitation.enabled) return false
    return shouldNotify(config.quiet[item.invitation.id], item.dueAt, now)
  })
}

export function noticeTag(id: string, at: Date): string {
  return `pansies-${id}-${at.getTime()}`
}

export function noticeInstant(dueAt: Date, mark: QuietMark | undefined): Date {
  const snooze = mark ? Date.parse(mark.snoozeUntil) : Number.NaN
  if (!Number.isNaN(snooze) && snooze > dueAt.getTime()) return new Date(snooze)
  return dueAt
}

export function scheduledNotices(
  config: InvitationsConfig,
  now: Date,
  timeZone: string,
  loggedAt: readonly Date[] = [],
): ScheduledNotice[] {
  if (!config.enabled || Number.isNaN(now.getTime())) return []
  const out: ScheduledNotice[] = []
  for (const invitation of config.items) {
    if (!invitation.enabled || !invitation.notify) continue
    const next = nextInstant(invitation, now, timeZone, config.quiet[invitation.id])
    if (next) {
      out.push({
        id: invitation.id,
        at: next,
        message: invitationMessage(invitation),
        tag: noticeTag(invitation.id, next),
      })
    }
    const snoozeAt = snoozeStillDue(invitation, config.quiet[invitation.id], now, timeZone, loggedAt)
    if (!snoozeAt) continue
    out.push({
      id: invitation.id,
      at: snoozeAt,
      message: invitationMessage(invitation),
      tag: noticeTag(invitation.id, snoozeAt),
    })
  }
  return out
}

export { localTimeZone }

function dueOccurrence(
  invitation: Invitation,
  mark: QuietMark | undefined,
  clock: ZonedClock,
  now: Date,
  timeZone: string,
  loggedAt: readonly Date[],
): Date | null {
  if (!invitation.enabled || invitation.days.length === 0) return null
  const quiet = mark ?? emptyQuiet()
  const snooze = Date.parse(quiet.snoozeUntil)
  if (!Number.isNaN(snooze) && snooze > now.getTime()) return null

  const todayAt = occurrenceOn(invitation, clock.date, timeZone)
  if (todayAt && todayAt.getTime() <= now.getTime()) {
    if (quiet.letGoOn === clock.date) return null
    if (loggedSince(loggedAt, todayAt)) return null
    return todayAt
  }

  if (Number.isNaN(snooze) || now.getTime() > snooze + SNOOZE_RETURN_MS) return null
  const yesterday = shiftDate(clock.date, -1)
  if (quiet.letGoOn === yesterday || quiet.letGoOn === clock.date) return null
  const previous = occurrenceOn(invitation, yesterday, timeZone)
  if (!previous || previous.getTime() > snooze) return null
  if (loggedSince(loggedAt, previous)) return null
  return previous
}

function occurrenceOn(invitation: Invitation, date: string, timeZone: string): Date | null {
  if (!runsOn(invitation, date, timeZone)) return null
  return wallInstant(date, invitation.time, timeZone)
}

function runsOn(invitation: Invitation, date: string, timeZone: string): boolean {
  const noon = wallInstant(date, "12:00", timeZone)
  if (!noon) return false
  try {
    return invitation.days.includes(zonedClock(noon, timeZone).weekday)
  } catch {
    return false
  }
}

function nextInstant(invitation: Invitation, now: Date, timeZone: string, mark: QuietMark | undefined): Date | null {
  let today = ""
  try {
    today = zonedClock(now, timeZone).date
  } catch {
    return null
  }
  for (let offset = 0; offset < 8; offset += 1) {
    const date = shiftDate(today, offset)
    if (mark && mark.letGoOn === date) continue
    if (!runsOn(invitation, date, timeZone)) continue
    const at = wallInstant(date, invitation.time, timeZone)
    if (!at || at.getTime() <= now.getTime()) continue
    return at
  }
  return null
}

function snoozeStillDue(
  invitation: Invitation,
  mark: QuietMark | undefined,
  now: Date,
  timeZone: string,
  loggedAt: readonly Date[],
): Date | null {
  const snooze = mark ? Date.parse(mark.snoozeUntil) : Number.NaN
  if (Number.isNaN(snooze) || snooze <= now.getTime()) return null
  const atSnooze = new Date(snooze)
  const still = dueInvitations(
    { enabled: true, items: [invitation], quiet: { [invitation.id]: mark ?? emptyQuiet() } },
    atSnooze,
    timeZone,
    loggedAt,
  )
  return still.length > 0 ? atSnooze : null
}

function loggedSince(loggedAt: readonly Date[], dueAt: Date): boolean {
  const due = dueAt.getTime()
  for (const stamp of loggedAt) {
    const time = stamp.getTime()
    if (!Number.isNaN(time) && time >= due) return true
  }
  return false
}

interface StoredRecord {
  item: Invitation
  quiet: QuietMark
}

function packRecords(records: StoredRecord[]): StoredRecord[][] {
  const chunks: StoredRecord[][] = []
  let current: StoredRecord[] = []
  for (const record of records) {
    const candidate = [...current, record]
    if (JSON.stringify({ version: VERSION, data: { records: candidate } }).length > MAX_DATA_SIZE && current.length > 0) {
      chunks.push(current)
      current = [record]
      continue
    }
    current = candidate
  }
  if (current.length > 0) chunks.push(current)
  return chunks
}

function configFromRecords(enabled: boolean, records: StoredRecord[]): InvitationsConfig {
  const items: Invitation[] = []
  const quiet: Record<string, QuietMark> = {}
  const seen = new Set<string>()
  for (const record of records) {
    if (seen.has(record.item.id)) continue
    seen.add(record.item.id)
    items.push(record.item)
    if (meaningful(record.quiet)) quiet[record.item.id] = record.quiet
  }
  return { enabled, items, quiet }
}

function loadParts(generation: string, count: number): StoredRecord[] {
  const records: StoredRecord[] = []
  for (let index = 1; index <= count; index += 1) {
    const versioned = validateVersionedData<unknown>(safeGetItem(partKey(generation, index)))
    if (!versioned) continue
    const raw = field(versioned.data, "records")
    if (!Array.isArray(raw)) continue
    for (const entry of raw) {
      const record = readRecord(entry)
      if (record) records.push(record)
    }
  }
  return records
}

function saveChunked(enabled: boolean, chunks: StoredRecord[][]): boolean {
  const generation = newGeneration()
  const written: string[] = []
  for (let index = 0; index < chunks.length; index += 1) {
    const key = partKey(generation, index + 1)
    const stored = safeSetItem(key, { version: VERSION, data: { records: chunks[index] } })
    if (!stored) {
      for (const saved of written) safeRemoveItem(saved)
      return false
    }
    written.push(key)
  }
  const manifest = safeSetItem(INVITATIONS_KEY, {
    version: VERSION,
    data: { enabled, items: [], quiet: {}, parts: chunks.length, generation },
  })
  if (!manifest) {
    for (const saved of written) safeRemoveItem(saved)
    return false
  }
  removePartKeys(generation)
  return true
}

function readRecord(value: unknown): StoredRecord | null {
  const item = readInvitation(field(value, "item"))
  if (!item) return null
  return { item, quiet: readMark(field(value, "quiet")) }
}

function removePartKeys(keepGeneration?: string): void {
  const keepPrefix = keepGeneration ? `${INVITATIONS_PART_PREFIX}${keepGeneration}_` : ""
  const keys: string[] = []
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index)
    if (!key || !key.startsWith(INVITATIONS_PART_PREFIX)) continue
    if (keepPrefix.length > 0 && key.startsWith(keepPrefix)) continue
    keys.push(key)
  }
  for (const key of keys) safeRemoveItem(key)
}

function partKey(generation: string, index: number): string {
  if (generation.length === 0) return `${INVITATIONS_PART_PREFIX}${index}`
  return `${INVITATIONS_PART_PREFIX}${generation}_${index}`
}

function readGeneration(data: unknown): string {
  const value = field(data, "generation")
  if (typeof value !== "string" || !/^[a-zA-Z0-9]{1,40}$/.test(value)) return ""
  return value
}

function newGeneration(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

function partsCount(data: unknown): number {
  const value = field(data, "parts")
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) return 0
  return Math.min(value, MAX_PARTS)
}

function readItems(value: unknown): Invitation[] {
  if (!Array.isArray(value)) return []
  const items: Invitation[] = []
  const seen = new Set<string>()
  for (const entry of value) {
    const item = readInvitation(entry)
    if (!item || seen.has(item.id)) continue
    seen.add(item.id)
    items.push(item)
  }
  return items
}

function readInvitation(value: unknown): Invitation | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null
  const id = field(value, "id")
  const time = field(value, "time")
  if (typeof id !== "string" || !isInvitationId(id) || isDangerousKey(id)) return null
  if (typeof time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null
  const days = readDays(field(value, "days"))
  return {
    id,
    time,
    days,
    message: readMessage(field(value, "message")),
    enabled: readBool(field(value, "enabled"), true),
    notify: readBool(field(value, "notify"), false),
  }
}

function readDays(value: unknown): number[] {
  if (!Array.isArray(value)) return [0, 1, 2, 3, 4, 5, 6]
  const days: number[] = []
  for (const entry of value) {
    if (typeof entry !== "number" || !Number.isInteger(entry)) continue
    if (entry < 0 || entry > 6 || days.includes(entry)) continue
    days.push(entry)
  }
  days.sort((a, b) => a - b)
  return days
}

function readMessage(value: unknown): string {
  if (typeof value !== "string") return ""
  return value.slice(0, MAX_MESSAGE)
}

function readQuiet(value: unknown): Record<string, QuietMark> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {}
  const quiet: Record<string, QuietMark> = {}
  for (const [key, entry] of Object.entries(value)) {
    if (isDangerousKey(key) || !isInvitationId(key)) continue
    const mark = readMark(entry)
    if (meaningful(mark)) quiet[key] = mark
  }
  return quiet
}

function readMark(value: unknown): QuietMark {
  const mark = emptyQuiet()
  if (typeof value !== "object" || value === null) return mark
  const letGoOn = field(value, "letGoOn")
  const snoozeUntil = field(value, "snoozeUntil")
  const lastNotifiedAt = field(value, "lastNotifiedAt")
  if (typeof letGoOn === "string" && isIsoDay(letGoOn)) mark.letGoOn = letGoOn
  if (typeof snoozeUntil === "string" && !Number.isNaN(Date.parse(snoozeUntil))) mark.snoozeUntil = new Date(snoozeUntil).toISOString()
  if (typeof lastNotifiedAt === "string" && !Number.isNaN(Date.parse(lastNotifiedAt))) {
    mark.lastNotifiedAt = new Date(lastNotifiedAt).toISOString()
  }
  return mark
}

function onlyKnown(quiet: Record<string, QuietMark>, items: Invitation[]): Record<string, QuietMark> {
  const ids = new Set(items.map((item) => item.id))
  const next: Record<string, QuietMark> = {}
  for (const [id, mark] of Object.entries(quiet)) {
    if (!ids.has(id) || !meaningful(mark)) continue
    next[id] = mark
  }
  return next
}

function meaningful(mark: QuietMark): boolean {
  return mark.letGoOn !== "" || mark.snoozeUntil !== "" || mark.lastNotifiedAt !== ""
}

function emptyQuiet(): QuietMark {
  return { letGoOn: "", snoozeUntil: "", lastNotifiedAt: "" }
}

function readBool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback
}

function field(value: unknown, key: string): unknown {
  if (typeof value !== "object" || value === null) return undefined
  if (isDangerousKey(key)) return undefined
  for (const [entryKey, entry] of Object.entries(value)) {
    if (entryKey === key) return entry
  }
  return undefined
}

function isInvitationId(value: string): boolean {
  return /^[0-9a-zA-Z_:-]{1,80}$/.test(value)
}

function loadNotedStamps(): string[] {
  try {
    const versioned = validateVersionedData<unknown>(safeGetItem(NOTED_KEY))
    if (!versioned) return []
    return readTimestampField(versioned.data, "times", MAX_NOTES)
  } catch {
    return []
  }
}

function newId(): string {
  const cryptoObj = globalThis.crypto
  if (cryptoObj && typeof cryptoObj.randomUUID === "function") return cryptoObj.randomUUID()
  return `inv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
}

function announce(name: string): void {
  if (typeof window === "undefined") return
  window.dispatchEvent(new Event(name))
}

export const MAX_INVITATION_MESSAGE = MAX_MESSAGE
