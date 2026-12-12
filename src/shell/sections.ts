import { archetypeCopy, getArchetypeSet } from "../archetypes"
import { loadSettings } from "../storage"

export const PRIMARY_COUNT = 4
export const ANIMAL_SECTION = 2
export const LETTERS_SECTION = 11

export function sectionLabels(archetypeTab: string): string[] {
  return [
    "Morning Check-In",
    "Evening Check-In",
    archetypeTab,
    "History",
    "Coffee",
    "Wasser",
    "Ziggy",
    "Medication",
    "Customize",
    "For a visit",
    "Noticing",
    "Letters",
  ]
}

export function initialSection(now: Date): number {
  return now.getHours() >= 16 ? 1 : 0
}

export const bootSection = initialSection(new Date())

export function bootLabels(): string[] {
  const settings = loadSettings()
  return sectionLabels(archetypeCopy(getArchetypeSet(settings.archetypeSet)).tabLabel)
}
