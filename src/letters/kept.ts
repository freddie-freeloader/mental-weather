import { MAX_DATA_SIZE, safeGetItem, safeSetItem } from "../security"
import type { LovedSeal } from "./share"

export const KEPT_PREFIX = "mental-weather:kept_"
export const KEPT_EVENT = "mental-weather:kept-changed"
const MAX_KEPT = 40

export interface KeptLetter extends LovedSeal {
  key: string
  keptAt: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function keptKey(tlock: string): string {
  return `${KEPT_PREFIX}${keptId(tlock)}`
}

export function isKept(tlock: string): boolean {
  return safeGetItem(keptKey(tlock)) !== null
}

export function listKept(): KeptLetter[] {
  const found: KeptLetter[] = []
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index)
      if (!key?.startsWith(KEPT_PREFIX)) continue
      const letter = readKept(key)
      if (letter) found.push(letter)
    }
  } catch {
    return found
  }
  return found.sort((a, b) => a.opensAt.localeCompare(b.opensAt) || a.key.localeCompare(b.key))
}

export function rememberKept(letter: LovedSeal, keptAt: string): boolean {
  if (Number.isNaN(Date.parse(keptAt))) return false
  const key = keptKey(letter.tlock)
  if (isKept(letter.tlock)) return true
  if (listKept().length >= MAX_KEPT) return false
  const payload = {
    version: "1.0.0",
    to: letter.to,
    opensAt: letter.opensAt,
    tlock: letter.tlock,
    keptAt,
  }
  if (JSON.stringify(payload).length > MAX_DATA_SIZE) return false
  const saved = safeSetItem(key, payload)
  if (saved) window.dispatchEvent(new Event(KEPT_EVENT))
  return saved
}

function readKept(key: string): KeptLetter | null {
  const raw = safeGetItem(key)
  if (!raw) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isRecord(parsed)) return null
  if (parsed.to !== null && typeof parsed.to !== "string") return null
  if (typeof parsed.opensAt !== "string" || typeof parsed.tlock !== "string" || typeof parsed.keptAt !== "string") {
    return null
  }
  return {
    key,
    to: typeof parsed.to === "string" ? parsed.to : null,
    opensAt: parsed.opensAt,
    tlock: parsed.tlock,
    keptAt: parsed.keptAt,
  }
}

function keptId(tlock: string): string {
  let hash = 2166136261
  for (let index = 0; index < tlock.length; index += 1) {
    hash ^= tlock.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16).padStart(8, "0")
}
