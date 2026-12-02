import { useEffect, useRef, useState } from "react"
import Button from "@mui/material/Button"
import Dialog from "@mui/material/Dialog"
import DialogActions from "@mui/material/DialogActions"
import DialogContent from "@mui/material/DialogContent"
import DialogTitle from "@mui/material/DialogTitle"
import { formatWhen } from "../letters/schedule"
import { captureSnapshot } from "../letters/snapshot"
import {
  deleteLetter,
  openedLetters,
  sealedLetters,
  type LetterRecord,
  type OpenedLetter,
  type SealedLetter,
} from "../letters/store"
import { SnapshotCompare } from "./SnapshotCompare"

function when(iso: string): string {
  const parsed = Date.parse(iso)
  if (Number.isNaN(parsed)) return "a later day"
  return formatWhen(new Date(parsed))
}

function Paper({ letter, now }: { letter: OpenedLetter; now: Date }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    ref.current?.focus()
  }, [])
  const today = captureSnapshot(now)
  return (
    <article ref={ref} className="letter-paper" tabIndex={-1} data-testid="letter-paper">
      <p className="eyebrow">From past you</p>
      <p className="meta">Written {when(letter.writtenAt)}</p>
      <p className="letter-text">{letter.body}</p>
      {letter.snapshot ? <SnapshotCompare then={letter.snapshot} today={today} /> : null}
    </article>
  )
}

export function LetterShelf({
  now,
  letters,
  busyId,
  readingId,
  notice,
  onOpen,
  onRead,
}: {
  now: Date
  letters: LetterRecord[]
  busyId: string | null
  readingId: string | null
  notice: string
  onOpen: (letter: SealedLetter) => void
  onRead: (id: string) => void
}) {
  const [pending, setPending] = useState<LetterRecord | null>(null)
  const sealed = sealedLetters({ letters, dismissedIds: [] })
  const opened = openedLetters({ letters, dismissedIds: [] })
  const nowMs = now.getTime()

  const confirmDelete = () => {
    if (!pending) return
    deleteLetter(pending.id)
    setPending(null)
  }

  return (
    <div className="letter-shelf">
      <h3>Sealed</h3>
      {sealed.length === 0 ? <p className="quiet">No sealed letters. That's fine.</p> : null}
      <div className="stack">
        {sealed.map((letter) => {
          const opens = Date.parse(letter.opensAt)
          const ready = Number.isFinite(opens) && opens <= nowMs
          return (
            <article key={letter.id} className="envelope" data-testid="sealed-letter">
              <span className="wax-dot" aria-hidden="true" />
              <p className="eyebrow">{ready ? "Waiting" : "Sealed"}</p>
              <h4>Opens {when(letter.opensAt)}</h4>
              {letter.hasSnapshot ? <p className="quiet">A snapshot of how you felt is inside.</p> : null}
              {ready ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busyId === letter.id}
                  onClick={() => onOpen(letter)}
                >
                  {busyId === letter.id ? "Opening…" : "Open"}
                </button>
              ) : (
                <p className="quiet">It stays closed until then.</p>
              )}
              <button type="button" className="btn btn-ghost" onClick={() => setPending(letter)}>
                Delete
              </button>
            </article>
          )
        })}
      </div>

      <h3>Keepsakes</h3>
      {opened.length === 0 ? <p className="quiet">Opened letters will rest here.</p> : null}
      <div className="stack">
        {opened.map((letter) => (
          <article key={letter.id} className="keepsake" data-testid="opened-letter">
            <p className="eyebrow">Opened</p>
            <h4>{when(letter.openedAt)}</h4>
            <p className="quiet">{letter.body.split("\n")[0]}</p>
            <div className="row">
              <button type="button" className="btn btn-ghost" onClick={() => onRead(letter.id)}>
                Read
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setPending(letter)}>
                Delete
              </button>
            </div>
            {readingId === letter.id ? <Paper letter={letter} now={now} /> : null}
          </article>
        ))}
      </div>

      {notice ? (
        <p className="notice-inline" role="status" aria-live="polite" data-testid="open-status">
          {notice}
        </p>
      ) : null}

      <Dialog
        open={pending !== null}
        onClose={() => setPending(null)}
        aria-labelledby="delete-letter-title"
        transitionDuration={0}
      >
        <DialogTitle id="delete-letter-title">Delete this letter?</DialogTitle>
        <DialogContent>
          It will leave this browser. Nothing else is asked of you.
        </DialogContent>
        <DialogActions>
          <Button autoFocus onClick={() => setPending(null)}>
            Keep it
          </Button>
          <Button color="secondary" onClick={confirmDelete} data-testid="confirm-delete">
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </div>
  )
}
