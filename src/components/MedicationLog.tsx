import { useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from "react"
import { Box, Button, TextField, Typography } from "@mui/material"
import {
  MAX_MEDICATION_DOSE,
  MAX_MEDICATION_NOTE,
  medicationDayHeading,
  removeMedicationEntry,
  updateMedicationEntry,
  type MedicationDay,
  type MedicationEntry,
} from "../medications"

const EARLIER_PREVIEW = 7

interface MedicationLogProps {
  today: string
  days: MedicationDay[]
  showToday: boolean
  onChanged: (status?: string, visible?: boolean) => void
}

export default function MedicationLog({ today, days, showToday, onChanged }: MedicationLogProps) {
  const [showAll, setShowAll] = useState(false)
  const todayEntries = days.find((day) => day.date === today)?.entries ?? []
  const earlier = days.filter((day) => day.date !== today)
  const visibleEarlier = showAll ? earlier : earlier.slice(0, EARLIER_PREVIEW)

  return (
    <Box sx={{ display: "grid", gap: 2 }}>
      {showToday && (
        <DayGroup
          headingId="medication-today"
          title="Today"
          date={today}
          entries={todayEntries}
          empty="Nothing logged yet today."
          testId="medication-today"
          onChanged={onChanged}
        />
      )}
      {visibleEarlier.map((day) => (
        <DayGroup
          key={day.date}
          headingId={`medication-day-${day.date}`}
          title={medicationDayHeading(day.date, today)}
          date={day.date}
          entries={day.entries}
          onChanged={onChanged}
        />
      ))}
      {earlier.length > EARLIER_PREVIEW && !showAll && (
        <Button type="button" variant="text" color="inherit" onClick={() => setShowAll(true)} sx={{ justifySelf: "start" }}>
          Show earlier days
        </Button>
      )}
    </Box>
  )
}

interface DayGroupProps {
  headingId: string
  title: string
  date: string
  entries: MedicationEntry[]
  empty?: string
  testId?: string
  onChanged: (status?: string, visible?: boolean) => void
}

function DayGroup({ headingId, title, date, entries, empty, testId, onChanged }: DayGroupProps) {
  return (
    <Box component="section" aria-labelledby={headingId} data-testid={testId}>
      <Typography id={headingId} variant="h6" component="h3" sx={{ mb: 0.5 }}>
        {title}
      </Typography>
      {entries.length === 0 ? (
        <Typography variant="body2" color="text.secondary">{empty}</Typography>
      ) : (
        <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
          {entries.map((entry) => (
            <MedicationEntryRow key={entry.id} entry={entry} date={date} onChanged={onChanged} />
          ))}
        </Box>
      )}
    </Box>
  )
}

interface MedicationEntryRowProps {
  entry: MedicationEntry
  date: string
  onChanged: (status?: string, visible?: boolean) => void
}

function MedicationEntryRow({ entry, date, onChanged }: MedicationEntryRowProps) {
  const [open, setOpen] = useState(false)
  const [dose, setDose] = useState(entry.dose)
  const [note, setNote] = useState(entry.note)
  const doseRef = useRef<HTMLInputElement>(null)
  const panelId = useId()
  const time = formatLogTime(entry.takenAt)
  const noteLabel = entry.note
    ? `Edit the note for ${entry.name} at ${time}`
    : `Add a dose or note for ${entry.name} at ${time}`

  useEffect(() => {
    if (!open) return
    doseRef.current?.focus()
  }, [open])

  function commit() {
    const nextDose = dose.trim()
    const nextNote = note.trim()
    if (nextDose === entry.dose && nextNote === entry.note) return
    const saved = updateMedicationEntry(date, entry.id, { dose: nextDose, note: nextNote })
    if (!saved) {
      onChanged("That note couldn't be saved on this device.", true)
      return
    }
    setDose(nextDose)
    setNote(nextNote)
    onChanged()
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Enter" && event.key !== "Escape") return
    event.preventDefault()
    commit()
    setOpen(false)
  }

  function remove() {
    const removed = removeMedicationEntry(date, entry.id)
    if (!removed) return
    onChanged(`Removed ${entry.name}.`)
  }

  return (
    <Box
      component="li"
      data-testid="medication-entry"
      sx={{ py: 1.25, borderTop: "1px solid", borderColor: "divider" }}
    >
      <Typography component="p" sx={{ m: 0, overflowWrap: "anywhere" }}>
        {time ? (
          <Box component="time" dateTime={entry.takenAt} sx={{ color: "text.secondary", mr: 1 }}>
            {time}
          </Box>
        ) : null}
        {entry.name}
      </Typography>
      {!open && entry.dose ? (
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>{entry.dose}</Typography>
      ) : null}
      {!open && entry.note ? (
        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{entry.note}</Typography>
      ) : null}
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 0.5 }}>
        <Button
          type="button"
          variant="text"
          color="inherit"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          aria-label={noteLabel}
          onClick={() => setOpen((value) => !value)}
        >
          Note
        </Button>
        <Button type="button" variant="text" color="inherit" aria-label={`Remove ${entry.name} at ${time}`} onClick={remove}>
          Remove
        </Button>
      </Box>
      {open ? (
        <Box id={panelId} sx={{ display: "grid", gap: 1, mt: 1, maxWidth: "28rem" }}>
          <EntryField
            label="Dose"
            value={dose}
            max={MAX_MEDICATION_DOSE}
            inputRef={doseRef}
            onChange={setDose}
            onBlur={commit}
            onKeyDown={onKeyDown}
          />
          <EntryField
            label="Note"
            value={note}
            max={MAX_MEDICATION_NOTE}
            onChange={setNote}
            onBlur={commit}
            onKeyDown={onKeyDown}
          />
        </Box>
      ) : null}
    </Box>
  )
}

interface EntryFieldProps {
  label: string
  value: string
  max: number
  inputRef?: RefObject<HTMLInputElement | null>
  onChange: (value: string) => void
  onBlur: () => void
  onKeyDown: (event: KeyboardEvent<HTMLElement>) => void
}

function EntryField({ label, value, max, inputRef, onChange, onBlur, onKeyDown }: EntryFieldProps) {
  return (
    <TextField
      label={label}
      size="small"
      fullWidth
      value={value}
      inputRef={inputRef}
      autoComplete="off"
      onChange={(event) => onChange(event.target.value.slice(0, max))}
      onBlur={onBlur}
      onKeyDown={onKeyDown}
      slotProps={{ htmlInput: { maxLength: max } }}
    />
  )
}

function formatLogTime(iso: string): string {
  const when = new Date(iso)
  if (Number.isNaN(when.getTime())) return ""
  return when.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
}
