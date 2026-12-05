import { loadQuestionnaire, sanitizeQuestionnaire, saveQuestionnaire } from "./questionnaire"
import { exportableInvitations, isInvitationsStorageKey, saveInvitations, type InvitationsConfig } from "./invitations"
import { DEFAULT_ARCHETYPE_SET_ID, isArchetypeSetId, type ArchetypeSetId } from "./archetypes"
import { LETTERS_KEY, lettersBackup, restoreLettersBackup } from "./letters/store"
const VERSION = "1.0.0"
const PREFIX = "mental-weather"

export type CheckInKind = "morning" | "evening"

interface Versioned<T> {
  version: string
  data: T
}

import {
  validateVersionedData,
  validateCheckInData,
  MAX_DATA_SIZE,
  MAX_ENTRIES,
  initSecurity,
  safeGetItem,
  safeSetItem,
  validateStorageKey as isSafeStorageKey,
  isDangerousKey,
} from './security'

// Initialize security on module load
initSecurity()

function todayKey(kind: CheckInKind): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  return `${PREFIX}:${kind}_${date}`
}

function validateStorageKey(key: string): boolean {
  return key.startsWith(`${PREFIX}:`)
}

/**
 * Check if storage would exceed limits
 */
function checkStorageLimits(): boolean {
  try {
    // Check total number of entries
    let count = 0
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key && validateStorageKey(key)) {
        count++
        if (count > MAX_ENTRIES) {
          console.warn(`[SECURITY] Storage limit exceeded: ${count} entries`)
          return false
        }
      }
    }
    return true
  } catch {
    return false
  }
}

export function loadToday<T>(kind: CheckInKind): T | null {
  try {
    const key = todayKey(kind)
    const raw = safeGetItem(key)
    if (!raw) return null
    
    const versioned = validateVersionedData<T>(raw)
    if (!versioned) {
      console.error("Invalid versioned data format")
      return null
    }
    
    // Validate the actual data structure
    if (!validateCheckInData(versioned.data)) {
      console.error("Invalid check-in data structure")
      return null
    }
    
    return versioned.data
  } catch (error) {
    console.error("Failed to load check-in", error)
    return null
  }
}

export function saveToday<T>(kind: CheckInKind, data: T): void {
  // Validate data before saving
  if (!validateCheckInData(data)) {
    console.error("Invalid data structure, not saving")
    return
  }
  
  // Check storage limits
  if (!checkStorageLimits()) {
    console.error("Storage limit exceeded, not saving")
    return
  }
  
  const key = todayKey(kind)
  const payload: Versioned<T> = { version: VERSION, data }
  
  try {
    const json = JSON.stringify(payload)
    
    // Check size limit
    if (json.length > MAX_DATA_SIZE) {
      console.error("Data size exceeds limit, not saving")
      return
    }
    
    safeSetItem(key, payload)
  } catch (error) {
    console.error("Failed to save check-in", error)
  }
}

export interface Settings {
  medicationName: string
  archetypeSet: ArchetypeSetId
}

export const DEFAULT_SETTINGS: Settings = {
  medicationName: "Promethazine",
  archetypeSet: DEFAULT_ARCHETYPE_SET_ID,
}

const SETTINGS_KEY = `${PREFIX}:settings`
export const QUESTIONNAIRE_KEY = `${PREFIX}:questionnaire`

function readSettings(raw: string): Partial<Settings> {
  const parsed: unknown = JSON.parse(raw)
  if (typeof parsed !== "object" || parsed === null || !("data" in parsed)) return {}
  const data: unknown = parsed.data
  if (typeof data !== "object" || data === null) return {}
  const out: Partial<Settings> = {}
  if ("medicationName" in data && typeof data.medicationName === "string") {
    out.medicationName = data.medicationName
  }
  if ("archetypeSet" in data && isArchetypeSetId(data.archetypeSet)) {
    out.archetypeSet = data.archetypeSet
  }
  return out
}

function normalizeSettings(data: Partial<Settings>): Settings {
  return {
    medicationName: typeof data.medicationName === "string" ? data.medicationName : DEFAULT_SETTINGS.medicationName,
    archetypeSet: isArchetypeSetId(data.archetypeSet) ? data.archetypeSet : DEFAULT_SETTINGS.archetypeSet,
  }
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    return normalizeSettings(readSettings(raw))
  } catch (error) {
    console.error("Failed to load settings", error)
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(patch: Partial<Settings>): void {
  const payload: Versioned<Settings> = {
    version: VERSION,
    data: normalizeSettings({ ...loadSettings(), ...patch }),
  }
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(payload))
}

export function listDays<T>(kind: CheckInKind): { date: string; data: T }[] {
  const prefix = `${PREFIX}:${kind}_`
  const out: { date: string; data: T }[] = []
  
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (!key?.startsWith(prefix)) continue
      
      try {
        const raw = safeGetItem(key)
        if (!raw) continue
        
        const versioned = validateVersionedData<T>(raw)
        if (!versioned) {
          console.error("Invalid versioned data format for key:", key)
          continue
        }
        
        // Validate the data structure
        if (!validateCheckInData(versioned.data)) {
          console.error("Invalid check-in data structure for key:", key)
          continue
        }
        
        out.push({ date: key.slice(prefix.length), data: versioned.data })
      } catch (error) {
        console.error("Failed to read check-in", key, error)
      }
    }
    
    return out.sort((a, b) => b.date.localeCompare(a.date))
  } catch (error) {
    console.error("Failed to list days", error)
    return []
  }
}

export interface Backup {
  app: "mental-weather"
  version: string
  exportedAt: string
  settings: Settings
  entries: Record<string, unknown>
  questionnaire?: unknown
  /** Optional. Missing in backups from before letters existed. */
  letters?: unknown
  invitations?: InvitationsConfig
}

export function exportAll(): Backup {
  const entries: Record<string, unknown> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i)
    if (!key?.startsWith(`${PREFIX}:`) || key === SETTINGS_KEY || key === QUESTIONNAIRE_KEY || key === LETTERS_KEY || key.startsWith(`${PREFIX}:kept_`) || isInvitationsStorageKey(key)) continue
    try {
      const raw = localStorage.getItem(key)
      if (raw) entries[key.slice(PREFIX.length + 1)] = (JSON.parse(raw) as Versioned<unknown>).data
    } catch (error) {
      console.error("Failed to export", key, error)
    }
  }
  const backup: Backup = {
    app: "mental-weather",
    version: VERSION,
    exportedAt: new Date().toISOString(),
    settings: loadSettings(),
    entries,
    questionnaire: loadQuestionnaire(),
  }
  const letters = lettersBackup()
  if (letters) backup.letters = letters
  const invitations = exportableInvitations()
  if (invitations) backup.invitations = invitations
  return backup
}

const MAX_BACKUP_CHARS = MAX_DATA_SIZE * MAX_ENTRIES * 4

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

// Any key exportAll writes, except the dedicated settings/questionnaire fields.
function isRestorableEntrySuffix(suffix: string): boolean {
  if (suffix.length === 0 || suffix.length > 200) return false
  if (suffix === "settings" || suffix === "questionnaire") return false
  if (isDangerousKey(suffix)) return false
  return isSafeStorageKey(`${PREFIX}:${suffix}`)
}

export interface ImportResult {
  count: number
  /** absent: backup predates letters. restored: letters were saved. unchanged: the field was rejected. */
  letters: "absent" | "restored" | "unchanged"
}

// Overwrites entries with the same day. A rejected letters field leaves stored letters alone.
export function importBackup(json: string): ImportResult {
  if (json.length > MAX_BACKUP_CHARS) throw new Error("Backup file is too large")
  const parsed: unknown = JSON.parse(json)
  if (!isRecord(parsed)) throw new Error("Invalid backup file")
  if (parsed.app !== "mental-weather" || !isRecord(parsed.entries)) {
    throw new Error("Not a mental-weather backup")
  }
  let count = 0
  for (const [key, data] of Object.entries(parsed.entries)) {
    if (key === "letters" || key.startsWith("kept_") || !isRestorableEntrySuffix(key) || !isRecord(data)) continue
    const stored = safeSetItem(`${PREFIX}:${key}`, { version: VERSION, data })
    if (stored) count++
  }
  let letters: ImportResult["letters"] = "absent"
  if ("letters" in parsed) {
    letters = restoreLettersBackup(parsed.letters) ? "restored" : "unchanged"
  }
  if (parsed.questionnaire) saveQuestionnaire(sanitizeQuestionnaire(parsed.questionnaire))
  if ("invitations" in parsed && parsed.invitations !== undefined && parsed.invitations !== null) {
    saveInvitations(parsed.invitations)
  }
  if (isRecord(parsed.settings)) {
    const medicationName = parsed.settings.medicationName
    const archetypeSet = parsed.settings.archetypeSet
    saveSettings({
      medicationName: typeof medicationName === "string" ? medicationName : DEFAULT_SETTINGS.medicationName,
      archetypeSet: isArchetypeSetId(archetypeSet) ? archetypeSet : DEFAULT_SETTINGS.archetypeSet,
    })
  }
  return { count, letters }
}

export function importAll(json: string): number {
  return importBackup(json).count
}
