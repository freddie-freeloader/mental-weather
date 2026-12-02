import { openSealedLetter } from "../letters/openFlow"
import { dismissReady, readyLetters } from "../letters/store"
import { useLetterFile } from "./useLetterFile"

export default function WaitingLetter({ now, onRead }: { now: Date; onRead: () => void }) {
  const file = useLetterFile()
  const ready = readyLetters(file, now)
  const first = ready[0]
  if (!first) return null
  const many = ready.length > 1

  return (
    <section className="waiting-letter" data-testid="waiting-letter" aria-label={many ? "Letters are waiting" : "A letter is waiting"}>
      <div>
        <p className="waiting-title">{many ? "Letters from past you are waiting." : "A letter from past you is waiting."}</p>
        <p className="quiet">It can be opened whenever you feel like it. There's no hurry.</p>
      </div>
      <div className="row">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            void openSealedLetter(first)
            onRead()
          }}
        >
          Read it
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => dismissReady(now)}>
          Not now
        </button>
      </div>
    </section>
  )
}
