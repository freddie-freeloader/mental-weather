import { useEffect, useRef, useState } from "react"
import { Box, Button, FormControlLabel, MenuItem, Switch, TextField, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material"
import { askNotificationPermission } from "../invitationNotices"
import {
  DEFAULT_INVITATION_MESSAGE,
  INVITATION_PRESETS,
  MAX_INVITATION_MESSAGE,
  createInvitation,
  invitationMessage,
  loadInvitations,
  saveInvitations,
  type Invitation,
  type InvitationsConfig,
  type QuietMark,
} from "../invitations"

const DAYS: readonly { value: number; short: string; long: string }[] = [
  { value: 0, short: "Su", long: "Sunday" },
  { value: 1, short: "Mo", long: "Monday" },
  { value: 2, short: "Tu", long: "Tuesday" },
  { value: 3, short: "We", long: "Wednesday" },
  { value: 4, short: "Th", long: "Thursday" },
  { value: 5, short: "Fr", long: "Friday" },
  { value: 6, short: "Sa", long: "Saturday" },
]

export default function GentleInvitations() {
  const [config, setConfig] = useState<InvitationsConfig>(loadInvitations)
  const [customIds, setCustomIds] = useState<string[]>([])
  const [permissionNote, setPermissionNote] = useState("")
  const focusId = useRef("")
  const configRef = useRef(config)

  useEffect(() => {
    configRef.current = config
  }, [config])

  useEffect(() => {
    const id = focusId.current
    if (!id) return
    focusId.current = ""
    const root = document.getElementById(`invitation-time-${id}`)
    const input = root instanceof HTMLInputElement ? root : root?.querySelector("input")
    if (input instanceof HTMLInputElement) input.focus()
  }, [config.items])

  const commit = (next: InvitationsConfig) => {
    configRef.current = next
    setConfig(next)
    saveInvitations(next)
  }

  const update = (id: string, patch: Partial<Invitation>) => {
    const current = configRef.current
    commit({
      ...current,
      items: current.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    })
  }

  const add = () => {
    const item = createInvitation()
    focusId.current = item.id
    commit({ ...config, items: [...config.items, item] })
  }

  const remove = (item: Invitation) => {
    const words = invitationMessage(item)
    const preview = words.length > 80 ? `${words.slice(0, 77)}...` : words
    if (!window.confirm(`Remove this invitation?\n\n${preview}\n\nYou can add another any time.`)) return
    const quiet: Record<string, QuietMark> = {}
    for (const [key, mark] of Object.entries(config.quiet)) {
      if (key !== item.id) quiet[key] = mark
    }
    commit({ ...config, items: config.items.filter((entry) => entry.id !== item.id), quiet })
  }

  const enableNotify = async (id: string) => {
    const permission = await askNotificationPermission()
    if (permission !== "granted") {
      setPermissionNote("Notifications stay off in this browser. The quiet card can still appear while Pansies is open.")
      return
    }
    setPermissionNote("")
    update(id, { notify: true })
  }

  const onWords = (item: Invitation, value: string) => {
    if (value === "custom") {
      setCustomIds((ids) => (ids.includes(item.id) ? ids : [...ids, item.id]))
      return
    }
    setCustomIds((ids) => ids.filter((id) => id !== item.id))
    update(item.id, { message: value === DEFAULT_INVITATION_MESSAGE ? "" : value })
  }

  return (
    <Box component="section" data-testid="gentle-invitations" aria-labelledby="gentle-invitations-title" sx={{ display: "grid", gap: 1.5, minWidth: 0 }}>
      <Typography id="gentle-invitations-title" variant="h4" component="h2">
        Gentle invitations
      </Typography>
      <Typography color="text.secondary">
        A quiet door, only if you want it. Off until you turn it on. Nothing here counts days or insists.
      </Typography>
      <Typography color="text.secondary" data-testid="invitation-notify-note">
        Phone notifications may only appear while Pansies is open or was used recently.
      </Typography>
      <FormControlLabel
        control={
          <Switch checked={config.enabled} onChange={(event) => commit({ ...config, enabled: event.target.checked })} />
        }
        label="Invitations on"
      />
      {permissionNote && (
        <Typography color="text.secondary" role="status">
          {permissionNote}
        </Typography>
      )}
      {config.items.length === 0 && (
        <Typography color="text.secondary">No invitations yet. You can add one if you'd like.</Typography>
      )}
      {config.items.map((item) => (
        <InvitationRow
          key={item.id}
          item={item}
          custom={customIds.includes(item.id) || wordsChoice(item.message) === "custom"}
          onUpdate={(patch) => update(item.id, patch)}
          onWords={(value) => onWords(item, value)}
          onNotify={(turnOn) => {
            if (!turnOn) update(item.id, { notify: false })
            else void enableNotify(item.id)
          }}
          onRemove={() => remove(item)}
        />
      ))}
      <Box>
        <Button variant="outlined" onClick={add}>
          Add an invitation
        </Button>
      </Box>
    </Box>
  )
}

function clockTime(value: string): string | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(value)
  if (!match) return null
  return `${match[1]}:${match[2]}`
}

function wordsChoice(message: string): string {
  const trimmed = message.trim()
  if (trimmed === "") return DEFAULT_INVITATION_MESSAGE
  for (const preset of INVITATION_PRESETS) {
    if (preset === message || preset === trimmed) return preset
  }
  return "custom"
}

function InvitationRow({
  item,
  custom,
  onUpdate,
  onWords,
  onNotify,
  onRemove,
}: {
  item: Invitation
  custom: boolean
  onUpdate: (patch: Partial<Invitation>) => void
  onWords: (value: string) => void
  onNotify: (turnOn: boolean) => void
  onRemove: () => void
}) {
  const choice = custom ? "custom" : wordsChoice(item.message)
  return (
    <Box data-testid="invitation-row" sx={{ display: "grid", gap: 1.25, minWidth: 0, p: 2, border: 1, borderColor: "divider", borderRadius: "1.15rem" }}>
      <TextField
        id={`invitation-time-${item.id}`}
        type="time"
        size="small"
        label="Time"
        value={item.time}
        onChange={(event) => {
          const time = clockTime(event.target.value)
          if (time) onUpdate({ time })
        }}
        sx={{ maxWidth: 220 }}
        slotProps={{ htmlInput: { step: 60 } }}
      />
      <Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>
          Days
        </Typography>
        <ToggleButtonGroup
          value={item.days}
          aria-label="Days"
          onChange={(_event, value) => {
            if (!Array.isArray(value)) return
            const days: number[] = []
            for (const entry of value) {
              if (typeof entry === "number" && Number.isInteger(entry)) days.push(entry)
            }
            onUpdate({ days })
          }}
          sx={{ flexWrap: "wrap", gap: 0.5 }}
        >
          {DAYS.map((day) => (
            <ToggleButton key={day.value} value={day.value} aria-label={day.long} sx={{ minWidth: 44, px: 1 }}>
              {day.short}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>
      <TextField
        select
        size="small"
        label="Words"
        value={choice}
        onChange={(event) => onWords(event.target.value)}
        fullWidth
        sx={{ minWidth: 0, "& .MuiSelect-select": { whiteSpace: "normal" } }}
      >
        {INVITATION_PRESETS.map((preset) => (
          <MenuItem key={preset} value={preset}>
            {preset}
          </MenuItem>
        ))}
        <MenuItem value="custom">Your own words</MenuItem>
      </TextField>
      {choice === "custom" && (
        <TextField
          size="small"
          label="Your words"
          value={item.message}
          onChange={(event) => onUpdate({ message: event.target.value.slice(0, MAX_INVITATION_MESSAGE) })}
          multiline
          minRows={2}
          fullWidth
          slotProps={{ htmlInput: { maxLength: MAX_INVITATION_MESSAGE } }}
        />
      )}
      <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center" }}>
        <FormControlLabel
          control={<Switch checked={item.enabled} onChange={(event) => onUpdate({ enabled: event.target.checked })} />}
          label="Active"
        />
        <FormControlLabel
          control={<Switch checked={item.notify} onChange={(event) => onNotify(event.target.checked)} />}
          label="Quiet phone notification"
        />
        <Button variant="text" color="inherit" onClick={onRemove} aria-label={`Remove invitation: ${invitationMessage(item)}`} data-testid="invitation-remove">
          Remove
        </Button>
      </Box>
      {!item.enabled && (
        <Typography variant="body2" color="text.secondary">
          Paused. It stays quiet.
        </Typography>
      )}
      {item.days.length === 0 && (
        <Typography variant="body2" color="text.secondary">
          No days selected, so this one stays quiet.
        </Typography>
      )}
    </Box>
  )
}
