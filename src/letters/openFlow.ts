import { quicknet } from "./drand"
import { openLetter } from "./seal"
import { markOpened, type SealedLetter } from "./store"

export const LETTER_OPEN_EVENT = "mental-weather:letter-open"

export type LetterOpenPhase = "opening" | "early" | "unavailable" | "opened"

export interface LetterOpenDetail {
  id: string
  phase: LetterOpenPhase
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

export function readOpenDetail(value: unknown): LetterOpenDetail | null {
  if (!isRecord(value)) return null
  const id = value.id
  const phase = value.phase
  if (typeof id !== "string" || id.length === 0) return null
  if (phase !== "opening" && phase !== "early" && phase !== "unavailable" && phase !== "opened") return null
  return { id, phase }
}

function publish(detail: LetterOpenDetail): void {
  if (typeof window === "undefined") return
  window.dispatchEvent(new CustomEvent(LETTER_OPEN_EVENT, { detail }))
}

let openingId: string | null = null

export async function openSealedLetter(letter: SealedLetter): Promise<void> {
  if (openingId) return
  openingId = letter.id
  try {
    await Promise.resolve()
    publish({ id: letter.id, phase: "opening" })
    const client = await quicknet()
    const result = await openLetter({
      tlock: letter.tlock,
      opensAtMs: Date.parse(letter.opensAt),
      nowMs: Date.now(),
      client,
    })
    if (result.status === "opened") {
      const saved = markOpened(letter.id, result.letter.body, result.letter.snapshot, new Date().toISOString())
      publish({ id: letter.id, phase: saved ? "opened" : "unavailable" })
      return
    }
    publish({ id: letter.id, phase: result.status })
  } catch {
    publish({ id: letter.id, phase: "unavailable" })
  } finally {
    openingId = null
  }
}
