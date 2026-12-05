import { useEffect, useState } from "react"
import { isKept, rememberKept } from "../letters/kept"
import { quicknet } from "../letters/drand"
import { formatWhen } from "../letters/schedule"
import { openLetter } from "../letters/seal"
import { lovedMoment, type LovedSeal } from "../letters/share"

type Opened =
  | { key: string; phase: "idle" }
  | { key: string; phase: "early" }
  | { key: string; phase: "unavailable" }
  | { key: string; phase: "opened"; body: string }

export function SharedLetter({ letter, now }: { letter: LovedSeal; now: Date }) {
  const opensAtMs = Date.parse(letter.opensAt)
  const waiting = lovedMoment(opensAtMs, now.getTime()) === "waiting"
  const [opened, setOpened] = useState<Opened>({ key: "", phase: "idle" })
  const [keptTlock, setKeptTlock] = useState<string | null>(null)
  const day = Number.isNaN(opensAtMs) ? letter.opensAt : formatWhen(new Date(opensAtMs))
  const phase = opened.key === letter.tlock ? opened.phase : "idle"
  const kept = keptTlock === letter.tlock || isKept(letter.tlock)

  useEffect(() => {
    if (waiting) return
    let alive = true
    const run = async () => {
      try {
        const client = await quicknet()
        const result = await openLetter({
          tlock: letter.tlock,
          opensAtMs,
          nowMs: now.getTime(),
          client,
        })
        if (!alive) return
        if (result.status === "opened") {
          setOpened({ key: letter.tlock, phase: "opened", body: result.letter.body })
          return
        }
        if (result.status === "early") {
          setOpened({ key: letter.tlock, phase: "early" })
          return
        }
        setOpened({ key: letter.tlock, phase: "unavailable" })
      } catch {
        if (alive) setOpened({ key: letter.tlock, phase: "unavailable" })
      }
    }
    void run()
    return () => {
      alive = false
    }
  }, [waiting, letter.tlock, opensAtMs, now])

  const keep = () => {
    const saved = rememberKept(letter, new Date().toISOString())
    if (saved) setKeptTlock(letter.tlock)
  }

  return (
    <article className="shared-letter" data-testid="shared-letter" aria-labelledby="shared-letter-title">
      <p className="eyebrow">Sealed</p>
      <h2 id="shared-letter-title">{letter.to ? `For ${letter.to}` : "A letter"}</h2>
      {phase === "opened" ? null : (
        <p className="quiet" data-testid="shared-waiting">
          This letter opens on {day}.
        </p>
      )}
      {phase === "idle" && !waiting ? <p className="quiet">Opening…</p> : null}
      {phase === "unavailable" ? (
        <p className="quiet" data-testid="shared-wait">
          It can wait. The time beacon can't be reached just now.
        </p>
      ) : null}
      {phase === "opened" && opened.phase === "opened" ? <p className="letter-text">{opened.body}</p> : null}
      <button type="button" className="btn" onClick={keep} disabled={kept} data-testid="keep-loved">
        {kept ? "Kept on this device" : "Keep it on this device"}
      </button>
    </article>
  )
}
