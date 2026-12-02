import { useEffect, useState } from "react"
import { LETTER_OPEN_EVENT, openSealedLetter, readOpenDetail, type LetterOpenDetail } from "../letters/openFlow"
import { LetterComposer } from "./LetterComposer"
import { LetterShelf } from "./LetterShelf"
import { useLetterFile } from "./useLetterFile"

const UNAVAILABLE = "This letter can't open right now. It can wait. Try again later."

function noticeFor(detail: LetterOpenDetail | null): string {
  if (!detail || detail.phase === "opening" || detail.phase === "opened") return ""
  if (detail.phase === "early") return "This letter is still sealed. It can wait."
  return UNAVAILABLE
}

export default function Letters({ now }: { now: Date }) {
  const file = useLetterFile()
  const [detail, setDetail] = useState<LetterOpenDetail | null>(null)
  const [manualId, setManualId] = useState<string | null>(null)

  useEffect(() => {
    const onOpen = (event: Event) => {
      if (!(event instanceof CustomEvent)) return
      const next = readOpenDetail(event.detail)
      if (next) setDetail(next)
    }
    window.addEventListener(LETTER_OPEN_EVENT, onOpen)
    return () => window.removeEventListener(LETTER_OPEN_EVENT, onOpen)
  }, [])

  const readingId = detail?.phase === "opened" ? detail.id : manualId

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
        readingId={readingId}
        notice={noticeFor(detail)}
        onOpen={(letter) => void openSealedLetter(letter)}
        onRead={setManualId}
      />
    </section>
  )
}
