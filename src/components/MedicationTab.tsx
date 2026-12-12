import { useState, type FormEvent } from "react"
import { Box, Button, TextField, Typography } from "@mui/material"
import { todayIso } from "../days"
import MedicationLog from "./MedicationLog"
import {
  addSavedMedication,
  listMedicationDays,
  loadSavedMedications,
  logMedication,
  removeSavedMedication,
  renameSavedMedication,
  setSavedDose,
  MAX_MEDICATION_DOSE,
  MAX_MEDICATION_NAME,
  type MedicationDay,
  type SavedMedication,
} from "../medications"

export default function MedicationTab() {
  const [saved, setSaved] = useState(loadSavedMedications)
  const [days, setDays] = useState(listMedicationDays)
  const [editing, setEditing] = useState(() => loadSavedMedications().length === 0)
  const [status, setStatus] = useState("")
  const [statusVisible, setStatusVisible] = useState(false)
  const [today] = useState(() => todayIso(new Date()))

  function sync(nextStatus?: string, visible = false) {
    const items = loadSavedMedications()
    setSaved(items)
    setDays(listMedicationDays())
    if (items.length === 0) setEditing(true)
    if (nextStatus !== undefined) {
      setStatus(nextStatus)
      setStatusVisible(visible)
    }
  }

  function log(item: SavedMedication) {
    const result = logMedication(item.id)
    if (result === "ok") {
      sync(`Logged ${item.name}.`)
      return
    }
    if (result === "full") {
      sync("That's plenty for today.", true)
      return
    }
    sync("That couldn't be saved on this device.", true)
  }

  return (
    <Box component="section" aria-labelledby="medication-heading" data-testid="medication-tab" sx={{ display: "grid", gap: 2, py: 1 }}>
      <Box>
        <Typography id="medication-heading" variant="h4" component="h2" gutterBottom>
          Medication
        </Typography>
        <Typography color="text.secondary">Tap a name when you take it.</Typography>
        <Typography color="text.secondary">Nothing is scheduled, and it stays on this device.</Typography>
        <Typography
          role="status"
          aria-live="polite"
          variant="body2"
          color="text.secondary"
          className={statusVisible ? undefined : "visually-hidden"}
          sx={{ m: statusVisible ? "0.75rem 0 0" : 0 }}
        >
          {status}
        </Typography>
      </Box>

      {saved.length > 0 && (
        <Button
          type="button"
          variant="text"
          color="inherit"
          aria-expanded={editing}
          aria-controls="saved-medications"
          onClick={() => setEditing((open) => !open)}
          sx={{ justifySelf: "start", px: 0.5 }}
        >
          {editing ? "Done editing" : "Edit medications"}
        </Button>
      )}

      {(editing || saved.length === 0) && (
        <SavedMedications items={saved} onChanged={sync} />
      )}

      {saved.length > 0 && (
        <Box role="group" aria-label="Your medications" sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
          {saved.map((item) => (
            <Button
              key={item.id}
              type="button"
              variant="outlined"
              aria-label={item.dose ? `Log ${item.name}, ${item.dose}` : `Log ${item.name}`}
              onClick={() => log(item)}
              sx={{
                flex: "0 1 auto",
                maxWidth: "100%",
                height: "auto",
                whiteSpace: "normal",
                justifyContent: "flex-start",
                textAlign: "left",
                borderRadius: "1rem",
                px: 1.6,
                py: 1,
              }}
            >
              <Box component="span" sx={{ display: "grid", justifyItems: "start" }}>
                <span>{item.name}</span>
                {item.dose ? (
                  <Box component="span" sx={{ fontWeight: 500, color: "text.secondary", fontSize: "0.85rem" }}>
                    {item.dose}
                  </Box>
                ) : null}
              </Box>
            </Button>
          ))}
        </Box>
      )}

      <MedicationLog today={today} days={days} showToday={saved.length > 0 || hasToday(days, today)} onChanged={sync} />
    </Box>
  )
}

function hasToday(days: MedicationDay[], today: string): boolean {
  return days.some((day) => day.date === today)
}

interface SavedMedicationsProps {
  items: SavedMedication[]
  onChanged: (status?: string, visible?: boolean) => void
}

function SavedMedications({ items, onChanged }: SavedMedicationsProps) {
  return (
    <Box id="saved-medications" data-testid="saved-medications" sx={{ display: "grid", gap: 1.5, maxWidth: "28rem" }}>
      {items.length > 0 && (
        <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none", display: "grid", gap: 1.5 }}>
          {items.map((item) => (
            <SavedMedicationRow key={item.id} item={item} onChanged={onChanged} />
          ))}
        </Box>
      )}
      <AddMedicationForm onChanged={onChanged} />
    </Box>
  )
}

interface SavedMedicationRowProps {
  item: SavedMedication
  onChanged: (status?: string, visible?: boolean) => void
}

function SavedMedicationRow({ item, onChanged }: SavedMedicationRowProps) {
  return (
    <Box component="li" sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center" }}>
      <TextField
        label="Name"
        size="small"
        defaultValue={item.name}
        autoComplete="off"
        onBlur={(event) => {
          const next = event.target.value
          const trimmed = next.trim()
          if (trimmed === item.name) {
            event.target.value = item.name
            return
          }
          const result = renameSavedMedication(item.id, next)
          if (result === "ok") {
            event.target.value = trimmed.slice(0, MAX_MEDICATION_NAME)
            onChanged()
            return
          }
          event.target.value = item.name
          if (result === "duplicate") onChanged("That name is already saved.", true)
          else if (result === "empty") onChanged("A name is needed.", true)
          else onChanged("That couldn't be saved on this device.", true)
        }}
        slotProps={{ htmlInput: { maxLength: MAX_MEDICATION_NAME, "aria-label": `Name for ${item.name}` } }}
        sx={{ flex: "1 1 10rem" }}
      />
      <TextField
        label="Usual dose"
        size="small"
        defaultValue={item.dose}
        autoComplete="off"
        onBlur={(event) => {
          const next = event.target.value
          const trimmed = next.trim()
          if (trimmed === item.dose) {
            event.target.value = item.dose
            return
          }
          if (!setSavedDose(item.id, next)) {
            event.target.value = item.dose
            onChanged("That couldn't be saved on this device.", true)
            return
          }
          event.target.value = trimmed.slice(0, MAX_MEDICATION_DOSE)
          onChanged()
        }}
        sx={{ flex: "1 1 8rem" }}
        slotProps={{ htmlInput: { maxLength: MAX_MEDICATION_DOSE, "aria-label": `Usual dose for ${item.name}` } }}
      />
      <Button type="button" variant="text" color="inherit" aria-label={`Remove ${item.name}`} onClick={() => {
        removeSavedMedication(item.id)
        onChanged()
      }}>
        Remove
      </Button>
    </Box>
  )
}

function AddMedicationForm({ onChanged }: { onChanged: (status?: string, visible?: boolean) => void }) {
  const [name, setName] = useState("")
  const [dose, setDose] = useState("")

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = addSavedMedication(name, dose)
    if (!result.ok) {
      if (result.reason === "duplicate") onChanged("That name is already saved.", true)
      else if (result.reason === "full") onChanged("That's as many as fit here.", true)
      else if (result.reason === "failed") onChanged("That couldn't be saved on this device.", true)
      return
    }
    setName("")
    setDose("")
    onChanged("")
  }

  return (
    <Box component="form" onSubmit={submit} autoComplete="off" sx={{ display: "grid", gap: 1.25 }}>
      <TextField
        label="Name"
        size="small"
        fullWidth
        value={name}
        autoComplete="off"
        onChange={(event) => setName(event.target.value.slice(0, MAX_MEDICATION_NAME))}
        slotProps={{ htmlInput: { "data-testid": "medication-name", maxLength: MAX_MEDICATION_NAME } }}
      />
      <TextField
        label="Usual dose"
        size="small"
        fullWidth
        value={dose}
        autoComplete="off"
        onChange={(event) => setDose(event.target.value.slice(0, MAX_MEDICATION_DOSE))}
        slotProps={{ htmlInput: { "data-testid": "medication-dose", maxLength: MAX_MEDICATION_DOSE } }}
      />
      <Button type="submit" variant="outlined" disabled={!name.trim()} sx={{ justifySelf: "start" }}>
        Save medication
      </Button>
    </Box>
  )
}
