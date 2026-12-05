import { describe, expect, it } from "vitest"
import type { Chain, ChainClient, ChainOptions, RandomnessBeacon } from "drand-client"
import { QUICKNET_CHAIN } from "./drand"
import { openLetter, sealLetter } from "./seal"
import {
  decodeLoved,
  encodeLoved,
  linkFits,
  lovedFile,
  lovedFromFile,
  lovedFromHash,
  lovedLink,
  lovedMoment,
  MAX_SHARE_URL,
  type LovedSeal,
} from "./share"

const ROUND = 29194612
const BEACON: RandomnessBeacon = {
  round: ROUND,
  randomness: "e3f4543801263a5e7ce7c3dd8348574b5995aef815a2aee669b4ec0c923d4cbb",
  signature: "b7ac734730329c7db81ab8b03f0badb5b0864e10831fb3bf70774a48be3acaa8eaab266f95538ae33deacbee4164283c",
}

class MockDrand implements ChainClient {
  options: ChainOptions = { disableBeaconVerification: true, noCache: true }
  private beacon: RandomnessBeacon | null

  constructor(beacon: RandomnessBeacon | null) {
    this.beacon = beacon
  }

  chain(): Chain {
    return { baseUrl: "mock://quicknet", info: () => Promise.resolve(QUICKNET_CHAIN) }
  }

  get(round: number): Promise<RandomnessBeacon> {
    if (!this.beacon || this.beacon.round !== round) return Promise.reject(new Error("network down"))
    return Promise.resolve(this.beacon)
  }

  latest(): Promise<RandomnessBeacon> {
    return this.get(this.beacon?.round ?? 1)
  }
}

const secret = "the thyme was kind and private"
const writtenAt = "2026-06-01T15:30:00.000Z"
const opensAt = "2026-06-02T08:00:00.000Z"
const opensAtMs = Date.parse(opensAt)

describe("loved letter share", () => {
  it("waits until the chosen day", () => {
    expect(lovedMoment(opensAtMs, opensAtMs - 1)).toBe("waiting")
    expect(lovedMoment(opensAtMs, opensAtMs)).toBe("due")
    expect(lovedMoment(Number.NaN, opensAtMs)).toBe("waiting")
  })

  it("seals, encodes, and decodes without putting the words in the link", async () => {
    const client = new MockDrand(BEACON)
    const sealed = await sealLetter({
      body: secret,
      writtenAt,
      opensAtMs,
      snapshot: null,
      client,
    })
    const letter: LovedSeal = { to: "Ada", opensAt, tlock: sealed.tlock }
    const encoded = encodeLoved(letter)
    const link = lovedLink("https://example.test/pansies/", letter)

    expect(link.startsWith("https://example.test/pansies/#loved.")).toBe(true)
    expect(link.includes(secret)).toBe(false)
    expect(link.split("#")[1]?.includes("?")).toBe(false)
    expect(linkFits(link)).toBe(true)
    expect(link.length).toBeLessThan(MAX_SHARE_URL)

    expect(decodeLoved(encoded)).toEqual(letter)
    expect(lovedFromHash(`#loved.${encoded}`)).toEqual(letter)
    expect(lovedFromFile(lovedFile(letter))).toEqual(letter)

    const waiting = await openLetter({
      tlock: decodeLoved(encoded)?.tlock ?? "",
      opensAtMs,
      nowMs: opensAtMs - 1,
      client,
    })
    expect(waiting).toEqual({ status: "early" })

    const opened = await openLetter({
      tlock: decodeLoved(encoded)?.tlock ?? "",
      opensAtMs,
      nowMs: opensAtMs,
      client: new MockDrand(BEACON),
    })
    expect(opened).toEqual({
      status: "opened",
      letter: { body: secret, writtenAt, snapshot: null },
    })
  })

  it("rejects a broken link and a letter with no name still round-trips", () => {
    expect(decodeLoved("not a seal")).toBeNull()
    expect(lovedFromHash("#welcome")).toBeNull()
    const letter: LovedSeal = { to: null, opensAt, tlock: "age-test-seal" }
    expect(decodeLoved(encodeLoved(letter))).toEqual(letter)
  })

  it("keeps a too-long link off the share path", () => {
    const letter: LovedSeal = { to: null, opensAt, tlock: "x".repeat(12_000) }
    const link = lovedLink("https://example.test/pansies/", letter)
    expect(linkFits(link)).toBe(false)
    expect(lovedFromFile(lovedFile(letter))?.tlock).toBe(letter.tlock)
  })
})
