import { useState } from "react"
import { formatWhen } from "../letters/schedule"
import { linkFits, lovedFile, lovedLink, type LovedSeal } from "../letters/share"

export function LovedLetterOffer({ letter }: { letter: LovedSeal }) {
  const pageUrl = `${window.location.origin}${window.location.pathname}${window.location.search}`
  const link = lovedLink(pageUrl, letter)
  const fits = linkFits(link)
  const [note, setNote] = useState("")
  const share = typeof navigator.share === "function"

  const send = async () => {
    if (!fits) return
    if (share) {
      try {
        await navigator.share({
          title: "A letter",
          text: "A letter, sealed until its day.",
          url: link,
        })
        setNote("You can send it whenever you like.")
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return
      }
    }
    try {
      await navigator.clipboard.writeText(link)
      setNote("The link is copied. You can send it whenever you like.")
    } catch {
      setNote("The link is here, if you'd like to copy it yourself.")
    }
  }

  const save = () => {
    const blob = new Blob([lovedFile(letter)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = "pansies-letter.json"
    anchor.click()
    URL.revokeObjectURL(url)
    setNote("The file is yours to send. The words stay inside it.")
  }

  return (
    <div className="stack" data-testid="loved-offer">
      <p className="quiet">
        Sealed until {formatWhen(new Date(letter.opensAt))}. You send it yourself, as a link or a file. The words stay
        inside it, not on a server.
      </p>
      {fits ? (
        <>
          <label className="lbl" htmlFor="loved-link">
            The link
          </label>
          <input id="loved-link" className="field share-link" readOnly value={link} data-testid="loved-link" />
          <button type="button" className="btn btn-primary" onClick={() => void send()} data-testid="send-loved">
            {share ? "Share link" : "Copy link"}
          </button>
        </>
      ) : (
        <p className="quiet" data-testid="loved-too-long">
          This letter is a bit long for a link. A file can still carry it.
        </p>
      )}
      <button type="button" className="btn" onClick={save} data-testid="save-loved-file">
        Save as file
      </button>
      <p className="meta" role="status" aria-live="polite">
        {note}
      </p>
    </div>
  )
}
