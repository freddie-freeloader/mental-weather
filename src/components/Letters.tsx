import { useEffect, useState } from "react"
import { LETTER_OPEN_EVENT, openSealedLetter, readOpenDetail, type LetterOpenDetail } from "../letters/openFlow"
import { loadLetterFile } from "../letters/store"
import { LetterComposer } from "./LetterComposer"
import { LetterShelf } from "./LetterShelf"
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
    if (!openRequestId) return
    const match = loadLetterFile().letters.find((letter) => letter.id === openRequestId)
    if (!match || match.state !== "sealed") return
    void openSealedLetter(match)
  }, [openRequestId])

  return (
    <section className="letters-page" aria-labelledby="letters-heading">
      <h2 id="letters-heading">A letter to future you</h2>
      <p className="lede">
        Write something for later. It stays sealed until the day you pick, and you can leave it unread.
      </p>
      <LetterComposer now={now} />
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
