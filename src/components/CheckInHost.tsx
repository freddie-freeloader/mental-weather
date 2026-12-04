import { useEffect, useRef } from "react"
import { Elm, type CheckInApp, type CheckInFlags } from "../CheckIn.elm"
import { checkInFlags } from "../checkin/snapshot"
import { saveCheckIn, type CheckInValues } from "../checkin/save"
import { QUESTIONNAIRE_CHANGED_EVENT } from "../questionnaire"
import type { CheckInKind } from "../storage"

export interface LikenessCard {
  title: string
  emoji: string
  name: string
  body: string
}

interface Props {
  kind: CheckInKind
  title: string
  onSaved?: (values: CheckInValues) => void
  cardFor?: (values: CheckInValues) => LikenessCard
}

export default function CheckInHost({ kind, title, onSaved, cardFor }: Props) {
  const nodeRef = useRef<HTMLDivElement>(null)
  const savedRef = useRef(onSaved)
  const cardRef = useRef(cardFor)
  savedRef.current = onSaved
  cardRef.current = cardFor

  useEffect(() => {
    const node = nodeRef.current
    if (!node) return
    const flags: CheckInFlags = checkInFlags(kind, title)
    const app: CheckInApp = Elm.CheckIn.init({ node, flags })
    let alive = true
    app.ports.submit.subscribe((answers) => {
      if (!alive) return
      const result = saveCheckIn(kind, title, answers)
      const card = result.values ? cardRef.current?.(result.values) : undefined
      app.ports.submitted.send({
        message: result.message,
        showCard: card !== undefined,
        cardTitle: card ? card.title : "",
        emoji: card ? card.emoji : "",
        name: card ? card.name : "",
        body: card ? card.body : "",
      })
      if (result.ok && result.values) savedRef.current?.(result.values)
    })
    const onQuestions = () => {
      if (!alive) return
      app.ports.replaceForm.send(checkInFlags(kind, title))
    }
    window.addEventListener(QUESTIONNAIRE_CHANGED_EVENT, onQuestions)
    return () => {
      alive = false
      window.removeEventListener(QUESTIONNAIRE_CHANGED_EVENT, onQuestions)
      node.replaceChildren()
    }
  }, [kind, title])

  return <div ref={nodeRef} />
}
