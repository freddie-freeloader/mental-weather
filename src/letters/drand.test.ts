import { describe, expect, it } from "vitest"
import { roundTime } from "drand-client"
import { QUICKNET_CHAIN, roundForReleaseMs } from "./drand"

const ON_ROUND = Date.parse("2026-06-02T08:00:00.000Z")

describe("release round", () => {
  it("uses the round that falls on the release time", () => {
    const round = roundForReleaseMs(ON_ROUND, QUICKNET_CHAIN)
    expect(roundTime(QUICKNET_CHAIN, round)).toBe(ON_ROUND)
  })

  it("uses the next round when the release time falls between rounds", () => {
    const between = ON_ROUND + 1500
    const round = roundForReleaseMs(between, QUICKNET_CHAIN)
    const available = roundTime(QUICKNET_CHAIN, round)
    expect(available).toBeGreaterThanOrEqual(between)
    expect(available - between).toBeLessThan(QUICKNET_CHAIN.period * 1000)
    expect(roundTime(QUICKNET_CHAIN, round - 1)).toBeLessThan(between)
  })
})
