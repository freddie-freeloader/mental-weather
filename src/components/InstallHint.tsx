import { useEffect, useState } from "react"

const DISMISS_KEY = "ophelia-pansies-install-dismissed"

interface InstallOffer {
  prompt: () => Promise<void>
  choice: () => Promise<string>
}

function dismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1"
  } catch {
    return true
  }
}

function installed(): boolean {
  if (window.matchMedia("(display-mode: standalone)").matches) return true
  return Reflect.get(navigator, "standalone") === true
}

function offerFrom(event: Event): InstallOffer | null {
  const prompt = Reflect.get(event, "prompt")
  if (typeof prompt !== "function") return null
  return {
    prompt: () => {
      const result: unknown = Reflect.apply(prompt, event, [])
      return result instanceof Promise ? result.then(() => undefined) : Promise.resolve()
    },
    choice: () => choiceOf(event),
  }
}

function choiceOf(event: Event): Promise<string> {
  const choice = Reflect.get(event, "userChoice")
  if (!(choice instanceof Promise)) return Promise.resolve("")
  return choice.then((value: unknown) => {
    if (typeof value !== "object" || value === null) return ""
    const outcome = Reflect.get(value, "outcome")
    return typeof outcome === "string" ? outcome : ""
  })
}

export default function InstallHint({ visible }: { visible: boolean }) {
  const [offer, setOffer] = useState<InstallOffer | null>(null)
  const [hidden, setHidden] = useState(() => dismissed() || installed())

  useEffect(() => {
    const onPrompt = (event: Event) => {
      if (dismissed() || installed()) {
        event.preventDefault()
        return
      }
      const next = offerFrom(event)
      if (!next) return
      event.preventDefault()
      setOffer(next)
    }
    window.addEventListener("beforeinstallprompt", onPrompt)
    return () => window.removeEventListener("beforeinstallprompt", onPrompt)
  }, [])

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, "1")
    } catch {
      // The hint still closes for this visit.
    }
    setHidden(true)
  }

  if (!visible || hidden || !offer) return null

  return (
    <aside className="install-hint" data-testid="install-hint">
      <p>
        Pansies can sit on your home screen. Only if you want it. You can still add it later from the browser menu.
      </p>
      <div className="install-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            const current = offer
            setOffer(null)
            void current
              .prompt()
              .then(() => current.choice())
              .then((outcome) => {
                if (outcome === "accepted") setHidden(true)
              })
              .catch(() => {
                // The browser dialog opens once. A later offer can show the hint again.
              })
          }}
        >
          Add
        </button>
        <button type="button" className="btn" onClick={dismiss}>
          No thanks
        </button>
      </div>
    </aside>
  )
}
