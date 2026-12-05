export const LOVED_PREFIX = "loved."
export const MAX_SHARE_URL = 8_000
export const MAX_LOVED_NAME = 80
export const MAX_TLOCK = 20_000

export interface LovedSeal {
  to: string | null
  opensAt: string
  tlock: string
}

export type LovedMoment = "waiting" | "due"

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function cleanLovedName(value: string): string | null {
  const name = value.replace(/\s+/g, " ").trim()
  if (!name) return null
  return name.slice(0, MAX_LOVED_NAME)
}

export function lovedMoment(opensAtMs: number, nowMs: number): LovedMoment {
  if (!Number.isFinite(opensAtMs) || !Number.isFinite(nowMs) || nowMs < opensAtMs) return "waiting"
  return "due"
}

export function encodeLoved(letter: LovedSeal): string {
  const json = JSON.stringify({
    v: 1,
    to: letter.to,
    opensAt: letter.opensAt,
    tlock: letter.tlock,
  })
  return bytesToBase64Url(new TextEncoder().encode(json))
}

export function decodeLoved(encoded: string): LovedSeal | null {
  const json = base64UrlToText(encoded)
  if (json === null) return null
  return parseLovedJson(json)
}

export function lovedFromHash(hash: string): LovedSeal | null {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash
  if (!raw.startsWith(LOVED_PREFIX)) return null
  return decodeLoved(raw.slice(LOVED_PREFIX.length))
}

export function lovedLink(pageUrl: string, letter: LovedSeal): string {
  const base = pageUrl.split("#")[0] ?? pageUrl
  return `${base}#${LOVED_PREFIX}${encodeLoved(letter)}`
}

export function linkFits(link: string): boolean {
  return link.length > 0 && link.length <= MAX_SHARE_URL
}

export function lovedFile(letter: LovedSeal): string {
  return JSON.stringify(
    {
      app: "mental-weather",
      kind: "loved-letter",
      v: 1,
      to: letter.to,
      opensAt: letter.opensAt,
      tlock: letter.tlock,
    },
    null,
    2,
  )
}

export function lovedFromFile(text: string): LovedSeal | null {
  return parseLovedJson(text)
}

function parseLovedJson(text: string): LovedSeal | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return null
  }
  if (!isRecord(parsed)) return null
  if (parsed.v !== 1 && parsed.kind !== "loved-letter") return null
  if (parsed.v !== undefined && parsed.v !== 1) return null
  if (parsed.to !== null && typeof parsed.to !== "string") return null
  if (typeof parsed.to === "string" && (parsed.to.length === 0 || parsed.to.length > MAX_LOVED_NAME)) return null
  if (typeof parsed.opensAt !== "string" || Number.isNaN(Date.parse(parsed.opensAt))) return null
  if (typeof parsed.tlock !== "string" || parsed.tlock.length === 0 || parsed.tlock.length > MAX_TLOCK) return null
  const to = typeof parsed.to === "string" ? parsed.to : null
  return { to, opensAt: parsed.opensAt, tlock: parsed.tlock }
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ""
  const size = 0x8000
  for (let index = 0; index < bytes.length; index += size) {
    const slice = bytes.subarray(index, index + size)
    binary += String.fromCharCode(...slice)
  }
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "")
}

function base64UrlToText(value: string): string | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null
  const pad = value.length % 4 === 0 ? "" : "=".repeat(4 - (value.length % 4))
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/") + pad
  try {
    const binary = atob(base64)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
    return new TextDecoder().decode(bytes)
  } catch {
    return null
  }
}
