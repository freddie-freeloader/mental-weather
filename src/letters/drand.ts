import { quicknetClient, roundAt, roundTime, type ChainClient, type ChainInfo } from "drand-client"

/**
 * Letters are timelocked to the public drand quicknet chain (3 second rounds),
 * the same chain Ophelia's Rosemaries uses.
 *
 * Sealing needs the network to read chain info and choose a round.
 * Opening needs the network again, to fetch that round's beacon.
 * The letter text is not sent. It stays in this browser, inside the ciphertext.
 *
 * If drand cannot be reached, sealing and opening stop. The letter is left as it is.
 * A beacon for a round does not exist before that round, so the ciphertext cannot
 * be opened early by reading localStorage.
 */
export const QUICKNET_HASH = "52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971"

export const QUICKNET_CHAIN: ChainInfo = {
  public_key:
    "83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a",
  period: 3,
  genesis_time: 1692803367,
  hash: QUICKNET_HASH,
  groupHash: "f477d5c89f21a17c863a7f937c6a6d15859414d2be09cd448d4279af331c5d3e",
  schemeID: "bls-unchained-g1-rfc9380",
  metadata: { beaconID: "quicknet" },
}

export function roundForReleaseMs(releaseTimeMs: number, chain: ChainInfo): number {
  if (!Number.isFinite(releaseTimeMs)) {
    throw new Error("Release time must be a finite timestamp")
  }
  if (releaseTimeMs < chain.genesis_time * 1000) {
    throw new Error("Release time is before the drand chain genesis")
  }
  // roundAt is the round already in progress. Its beacon can exist up to one
  // period before the release time. Use the first round whose beacon time is
  // at or after the release, so the ciphertext cannot be opened early.
  const started = roundAt(releaseTimeMs, chain)
  const round = roundTime(chain, started) >= releaseTimeMs ? started : started + 1
  if (!Number.isInteger(round) || round < 1) {
    throw new Error("Drand round is invalid")
  }
  return round
}

export async function quicknet(): Promise<ChainClient> {
  const client = quicknetClient()
  const info = await client.chain().info()
  if (info.hash !== QUICKNET_HASH) {
    throw new Error("Unexpected drand chain")
  }
  return client
}
