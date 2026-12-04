import { analyzeSet, archetypeCopy } from "../archetypes"
import type { CheckInValues } from "../checkin/save"
import CheckInHost from "./CheckInHost"
import { useArchetypeSet } from "./useArchetypeSet"

export default function EveningCheckIn({ onSaved }: { onSaved?: () => void }) {
  const { set } = useArchetypeSet()
  const copy = archetypeCopy(set)
  return (
    <CheckInHost
      kind="evening"
      title="Evening Check-In"
      onSaved={() => onSaved?.()}
      cardFor={(values) => {
        const { archetype } = analyzeSet(asRecord(values), set)
        return { title: copy.cardTitle, emoji: archetype.emoji, name: archetype.name, body: archetype.message }
      }}
    />
  )
}

function asRecord(values: CheckInValues): Record<string, unknown> {
  const data: Record<string, unknown> = {}
  for (const key of Object.keys(values)) {
    const value = values[key]
    if (value !== undefined) data[key] = value
  }
  return data
}
