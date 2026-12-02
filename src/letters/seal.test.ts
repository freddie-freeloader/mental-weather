import { describe, expect, it } from "vitest"
import type { Chain, ChainClient, ChainOptions, RandomnessBeacon } from "drand-client"
import { QUICKNET_CHAIN } from "./drand"
import { MAX_BODY, openLetter, sealLetter } from "./seal"
import type { MoodSnapshot } from "./snapshot"

const ROUND = 29194612
const BEACON: RandomnessBeacon = {
  round: ROUND,
  randomness: "e3f4543801263a5e7ce7c3dd8348574b5995aef815a2aee669b4ec0c923d4cbb",
  signature: "b7ac734730329c7db81ab8b03f0badb5b0864e10831fb3bf70774a48be3acaa8eaab266f95538ae33deacbee4164283c",
}

class MockDrand implements ChainClient {
  options: ChainOptions = { disableBeaconVerification: true, noCache: true }
  gets = 0
  private beacon: RandomnessBeacon | null
  private fail: boolean

  constructor(beacon: RandomnessBeacon | null, fail = false) {
    this.beacon = beacon
    this.fail = fail
  }

  chain(): Chain {
    return {
      baseUrl: "mock://quicknet",
      info: () => Promise.resolve(QUICKNET_CHAIN),
    }
  }

  get(round: number): Promise<RandomnessBeacon> {
    this.gets += 1
    if (this.fail || !this.beacon || this.beacon.round !== round) {
      return Promise.reject(new Error("network down"))
    }
    return Promise.resolve(this.beacon)
  }

  latest(): Promise<RandomnessBeacon> {
    return this.get(this.beacon?.round ?? 1)
  }
}

const secret = "the thyme was kind and private"
const writtenAt = "2026-06-01T15:30:00.000Z"
const opensAtMs = Date.parse("2026-06-02T08:00:00.000Z")

const snapshot: MoodSnapshot = {
  kind: "evening",
  date: "2026-06-01",
  mood: 2,
  energy: 3,
  note: "quiet rain",
  archetypeName: "Turtle",
  archetypeEmoji: "🐢",
}

describe("letter seal", () => {
  it("seals with mocked drand and opens only once the round can be read", async () => {
    const client = new MockDrand(BEACON)
    const sealed = await sealLetter({
      body: `  ${secret}  `,
      writtenAt,
      opensAtMs,
      snapshot,
      client,
    })

    expect(sealed.releaseRound).toBe(ROUND)
    expect(sealed.tlock.includes(secret)).toBe(false)
    expect(sealed.tlock.includes("quiet rain")).toBe(false)
    expect(client.gets).toBe(0)

    const early = await openLetter({
      tlock: sealed.tlock,
      opensAtMs,
      nowMs: opensAtMs - 1,
      client,
    })
    expect(early).toEqual({ status: "early" })
    expect(client.gets).toBe(0)

    const opened = await openLetter({
      tlock: sealed.tlock,
      opensAtMs,
      nowMs: opensAtMs + 60_000,
      client,
    })
    expect(opened).toEqual({
      status: "opened",
      letter: { body: secret, writtenAt, snapshot },
    })
  })

  it("stays sealed when the drand round is still in the future", async () => {
    const client = new MockDrand(BEACON)
    const futureMs = Date.now() + 5 * 365 * 24 * 60 * 60 * 1000
    const sealed = await sealLetter({
      body: secret,
      writtenAt,
      opensAtMs: futureMs,
      snapshot: null,
      client,
    })
    expect(sealed.tlock.includes(secret)).toBe(false)

    const blocked = await openLetter({
      tlock: sealed.tlock,
      opensAtMs: futureMs,
      nowMs: futureMs + 60_000,
      client,
    })
    expect(blocked).toEqual({ status: "early" })
    expect(client.gets).toBe(0)
  })

  it("rejects a long letter before sealing it", async () => {
    const client = new MockDrand(BEACON)
    await expect(
      sealLetter({
        body: "a".repeat(MAX_BODY + 1),
        writtenAt,
        opensAtMs,
        snapshot: null,
        client,
      }),
    ).rejects.toThrow(/long to seal/)
    expect(client.gets).toBe(0)
  })

  it("returns a calm unavailable result when drand cannot be reached", async () => {
    const client = new MockDrand(BEACON, true)
    const sealed = await sealLetter({
      body: secret,
      writtenAt,
      opensAtMs,
      snapshot: null,
      client,
    })
    const result = await openLetter({
      tlock: sealed.tlock,
      opensAtMs,
      nowMs: opensAtMs + 60_000,
      client,
    })
    expect(result).toEqual({ status: "unavailable" })
    expect(client.gets).toBe(1)
  })
})
