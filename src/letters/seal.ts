import { timelockDecrypt, timelockEncrypt, Buffer } from "tlock-js"
import type { ChainClient } from "drand-client"
import { QUICKNET_CHAIN, roundForReleaseMs } from "./drand"
import { cloneSnapshot, isMoodSnapshot, type MoodSnapshot } from "./snapshot"

export const MAX_BODY = 4_000

export interface LetterContents {
  body: string
  writtenAt: string
  snapshot: MoodSnapshot | null
}

export type OpenResult =
  | { status: "opened"; letter: LetterContents }
  | { status: "early" }
  | { status: "unavailable" }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function cleanBody(value: string): string {
  return value.trim()
}

export function parseContents(raw: string): LetterContents | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return null
  }
  if (!isRecord(parsed)) return null
  if (typeof parsed.body !== "string") return null
  const body = cleanBody(parsed.body)
  if (!body || body.length > MAX_BODY) return null
  if (typeof parsed.writtenAt !== "string" || Number.isNaN(Date.parse(parsed.writtenAt))) return null
  if (parsed.snapshot !== null && !isMoodSnapshot(parsed.snapshot)) return null
  return {
    body,
    writtenAt: parsed.writtenAt,
    snapshot: parsed.snapshot === null ? null : cloneSnapshot(parsed.snapshot),
  }
}

function tooEarly(error: unknown): boolean {
  const message = error instanceof Error ? error.message : ""
  return /too early|decryptable at round|still sealed/i.test(message)
}

export async function sealLetter(input: {
  body: string
  writtenAt: string
  opensAtMs: number
  snapshot: MoodSnapshot | null
  client: ChainClient
}): Promise<{ tlock: string; releaseRound: number }> {
  const body = cleanBody(input.body)
  if (!body) throw new Error("Write a few lines before sealing.")
  if (body.length > MAX_BODY) throw new Error("This letter is a bit long to seal.")
  if (Number.isNaN(Date.parse(input.writtenAt))) throw new Error("Written time is not valid.")
  const releaseRound = roundForReleaseMs(input.opensAtMs, QUICKNET_CHAIN)
  const payload = JSON.stringify({
    body,
    writtenAt: input.writtenAt,
    snapshot: input.snapshot,
  })
  const tlock = await timelockEncrypt(releaseRound, Buffer.from(payload, "utf8"), input.client)
  return { tlock, releaseRound }
}

export async function openLetter(input: {
  tlock: string
  opensAtMs: number
  nowMs: number
  client: ChainClient
}): Promise<OpenResult> {
  if (!Number.isFinite(input.opensAtMs) || input.nowMs < input.opensAtMs) {
    return { status: "early" }
  }
  try {
    const plaintext = await timelockDecrypt(input.tlock, input.client)
    const letter = parseContents(plaintext.toString("utf8"))
    if (!letter) return { status: "unavailable" }
    return { status: "opened", letter }
  } catch (error) {
    if (tooEarly(error)) return { status: "early" }
    return { status: "unavailable" }
  }
}
