import { useState } from "react"
import Button from "@mui/material/Button"
import { PansyMark } from "./PansyMark"
import { quicknet } from "../letters/drand"
import { MAX_BODY, sealLetter, cleanBody } from "../letters/seal"
import {
  OPEN_PRESETS,
  describeChoice,
  formatWhen,
  isDateChoice,
  resolveOpenAt,
  tomorrowDateValue,
  type OpenChoice,
} from "../letters/schedule"
import { captureSnapshot } from "../letters/snapshot"
import { rememberSealed } from "../letters/store"
import { cleanLovedName, type LovedSeal } from "../letters/share"
import { LovedLetterOffer } from "./LovedLetterOffer"

export function LetterComposer({ now }: { now: Date }) {
  const [text, setText] = useState("")
  const [audience, setAudience] = useState<"self" | "loved">("self")
  const [lovedName, setLovedName] = useState("")
  const [choice, setChoice] = useState<OpenChoice>("tomorrow-morning")
  const [attach, setAttach] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState("")
  const [offer, setOffer] = useState<LovedSeal | null>(null)
  const available = captureSnapshot(now)
  const summary = describeChoice(choice, now)

  const seal = async () => {
    const body = cleanBody(text)
    if (!body) {
      setStatus("Write a few lines when you're ready.")
      return
    }
    if (body.length > MAX_BODY) {
      setStatus("This letter is a bit long to seal. A shorter one can still be kept.")
      return
    }
    const resolved = resolveOpenAt(choice, now)
    if ("error" in resolved) {
      setStatus(resolved.error)
      return
    }
    const writtenAt = new Date().toISOString()
    const forLoved = audience === "loved"
    const snapshot = forLoved ? null : attach ? captureSnapshot(now) : null
    setBusy(true)
    setStatus("Sealing…")
    try {
      const client = await quicknet()
      const sealed = await sealLetter({
        body,
        writtenAt,
        opensAtMs: resolved.opensAt.getTime(),
        snapshot,
        client,
      })
      if (forLoved) {
        setOffer({
          to: cleanLovedName(lovedName),
          opensAt: resolved.opensAt.toISOString(),
          tlock: sealed.tlock,
        })
        setText("")
        setStatus("")
        return
      }
      const saved = rememberSealed({
        id: crypto.randomUUID(),
        state: "sealed",
        writtenAt,
        opensAt: resolved.opensAt.toISOString(),
        releaseRound: sealed.releaseRound,
        tlock: sealed.tlock,
        hasSnapshot: snapshot !== null,
      })
      if (!saved) {
        setStatus("This letter couldn't be kept. It may be too long to store here.")
        return
      }
      setText("")
      setAttach(false)
      if (attach && !snapshot) {
        setStatus(`Sealed until ${formatWhen(resolved.opensAt)}. No check-in was saved today, so it went on its own.`)
        return
      }
      setStatus(`Sealed. It will wait until ${formatWhen(resolved.opensAt)}.`)
    } catch {
      setStatus("The time beacon can't be reached just now. Your words are still here. You can try sealing again later.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="letter-compose"
      onSubmit={(event) => {
        event.preventDefault()
        void seal()
      }}
    >
      <p className="lbl" id="letter-for-label">
        Who it is for
      </p>
      <div className="choices" role="group" aria-labelledby="letter-for-label">
        <button
          type="button"
          className="choice"
          aria-pressed={audience === "self"}
          onClick={() => {
            setAudience("self")
            setOffer(null)
          }}
        >
          Future me
        </button>
        <button
          type="button"
          className="choice"
          aria-pressed={audience === "loved"}
          data-testid="letter-for-loved"
          onClick={() => {
            setAudience("loved")
            setAttach(false)
            setOffer(null)
          }}
        >
          Someone I love
        </button>
      </div>
      {audience === "loved" ? (
        <div className="date-row">
          <label className="lbl" htmlFor="loved-name">
            To
          </label>
          <input
            id="loved-name"
            className="field"
            value={lovedName}
            maxLength={80}
            placeholder="Their name, if you'd like. You can leave this blank."
            onChange={(event) => setLovedName(event.target.value)}
          />
        </div>
      ) : null}
      <label className="lbl" htmlFor="letter-body">
        The letter
      </label>
      <textarea
        id="letter-body"
        className="field letter-body"
        rows={10}
        value={text}
        readOnly={busy}
        data-testid="letter-body"
        placeholder={
          audience === "loved"
            ? "Write something kind, for them to read on the day you chose."
            : "Write as if you will open this on the day you chose."
        }
        onChange={(event) => setText(event.target.value)}
      />
      <p className="lbl" id="open-when-label">
        When it opens
      </p>
      <div className="choices" role="group" aria-labelledby="open-when-label">
        {OPEN_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className="choice"
            aria-pressed={!isDateChoice(choice) && choice === preset.id}
            onClick={() => setChoice(preset.id)}
          >
            {preset.label}
          </button>
        ))}
        <button
          type="button"
          className="choice"
          aria-pressed={isDateChoice(choice)}
          onClick={() => setChoice({ kind: "date", date: isDateChoice(choice) ? choice.date : tomorrowDateValue(now) })}
        >
          Pick a date
        </button>
      </div>
      {isDateChoice(choice) ? (
        <div className="date-row">
          <label className="lbl" htmlFor="open-on">
            Open on
          </label>
          <input
            id="open-on"
            className="field"
            type="date"
            value={choice.date}
            min={tomorrowDateValue(now)}
            onChange={(event) => setChoice({ kind: "date", date: event.target.value })}
          />
        </div>
      ) : null}
      <p className="meta" data-testid="open-summary">
        {summary}
      </p>
      {audience === "self" ? (
        <>
          <label className="attach">
            <input
              type="checkbox"
              checked={attach && available !== null}
              disabled={!available}
              onChange={(event) => setAttach(event.target.checked)}
            />
            <span>Include today's check-in, if you'd like future you to see it.</span>
          </label>
          <p className="quiet">
            {available
              ? "Optional. It would show the mood from today's check-in, beside however you feel then."
              : "No check-in is saved for today. You can still write, with or without one later."}
          </p>
          {attach && available ? (
            <p className="quiet">
              It will include this {available.kind} check-in. Mood {available.mood ?? "not noted"}, energy {available.energy ?? "not noted"}.
            </p>
          ) : null}
        </>
      ) : (
        <p className="quiet">You send this one yourself. It is not kept on the future-you shelf.</p>
      )}
      <p className="quiet" id="letter-network">
        Sealing and opening ask the public drand network for a time beacon. The words stay on this device, and the seal can't be read early, even from this browser's storage. If drand can't be reached, the letter waits.
      </p>
      <Button
        type="submit"
        className="seal-button"
        disabled={busy}
        aria-describedby="letter-network"
        data-testid="seal-letter"
      >
        <span className="seal-wax" aria-hidden="true">
          <PansyMark className="pansy pansy-on-wax" />
        </span>
        <span className="seal-caption">{busy ? "Sealing…" : "Seal"}</span>
      </Button>
      <p className="meta" role="status" aria-live="polite" data-testid="letter-status">
        {status}
      </p>
      {offer ? <LovedLetterOffer letter={offer} /> : null}
    </form>
  )
}
