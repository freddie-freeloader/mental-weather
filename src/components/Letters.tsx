import { useEffect, useState } from "react"
import { KEPT_EVENT, listKept, type KeptLetter } from "../letters/kept"
import { LETTER_OPEN_EVENT, openSealedLetter, readOpenDetail, type LetterOpenDetail } from "../letters/openFlow"
import { lovedFromFile, type LovedSeal } from "../letters/share"
import { loadLetterFile } from "../letters/store"
import { formatWhen } from "../letters/schedule"
import { LetterComposer } from "./LetterComposer"
import { LetterShelf } from "./LetterShelf"
import { SharedLetter } from "./SharedLetter"
import { useLetterFile } from "./useLetterFile"

const UNAVAILABLE = "This letter can't open right now. It can wait. Try again later."

function noticeFor(detail: LetterOpenDetail | null): string {
  if (!detail || detail.phase === "opening" || detail.phase === "opened") return ""
  if (detail.phase === "early") return "This letter is still sealed. It can wait."
  return UNAVAILABLE
}

export default function Letters({ now, openRequestId }: { now: Date; openRequestId: string | null }) {
  const file = useLetterFile()
  const [detail, setDetail] = useState<LetterOpenDetail | null>(null)
  const [readingId, setReadingId] = useState<string | null>(null)
  const [fromFile, setFromFile] = useState<LovedSeal | null>(null)
  const [kept, setKept] = useState<KeptLetter[]>(() => listKept())
  const [keptOpen, setKeptOpen] = useState<LovedSeal | null>(null)

  useEffect(() => {
    const onOpen = (event: Event) => {
      if (!(event instanceof CustomEvent)) return
      const next = readOpenDetail(event.detail)
      if (!next) return
      setDetail(next)
      if (next.phase === "opened") setReadingId(next.id)
    }
    window.addEventListener(LETTER_OPEN_EVENT, onOpen)
    return () => window.removeEventListener(LETTER_OPEN_EVENT, onOpen)
  }, [])

  useEffect(() => {
    const refresh = () => setKept(listKept())
    window.addEventListener(KEPT_EVENT, refresh)
    return () => window.removeEventListener(KEPT_EVENT, refresh)
  }, [])

  useEffect(() => {
    if (!openRequestId) return
    const match = loadLetterFile().letters.find((letter) => letter.id === openRequestId)
    if (!match || match.state !== "sealed") return
    void openSealedLetter(match)
  }, [openRequestId])

  return (
    <section className="letters-page" aria-labelledby="letters-heading">
      <h2 id="letters-heading">A letter to future you</h2>
      <p className="lede">
        Write something for later. It can be for a future you, or for someone you love. It stays sealed until the day you pick.
      </p>
      <LetterComposer now={now} />
      <label className="btn" data-testid="open-loved-file">
        Bring a letter file
        <input
          className="visually-hidden"
          type="file"
          accept="application/json,.json"
          onChange={(event) => {
            const input = event.currentTarget
            const chosen = input.files?.[0]
            input.value = ""
            if (!chosen) return
            void chosen.text().then((text) => {
              setFromFile(lovedFromFile(text))
            })
          }}
        />
      </label>
      {fromFile ? <SharedLetter letter={fromFile} now={now} /> : null}
      {kept.length > 0 ? (
        <div className="stack">
          <h3>Letters you are keeping</h3>
          {kept.map((letter) => (
            <button
              key={letter.key}
              type="button"
              className="btn"
              onClick={() => setKeptOpen({ to: letter.to, opensAt: letter.opensAt, tlock: letter.tlock })}
            >
              {letter.to ? `For ${letter.to}` : "A letter"} · {formatWhen(new Date(letter.opensAt))}
            </button>
          ))}
          {keptOpen ? <SharedLetter letter={keptOpen} now={now} /> : null}
        </div>
      ) : null}
      <LetterShelf
        now={now}
        letters={file.letters}
        busyId={detail?.phase === "opening" ? detail.id : null}
        opening={detail?.phase === "opening"}
        readingId={readingId}
        notice={noticeFor(detail)}
        onOpen={(letter) => void openSealedLetter(letter)}
        onRead={setReadingId}
      />
    </section>
  )
}
