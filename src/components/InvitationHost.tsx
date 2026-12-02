import { useEffect, useMemo, useState } from "react"
import { publishNotices } from "../invitationNotices"
import {
  INVITATIONS_EVENT,
  NOTED_EVENT,
  SNOOZE_MS,
  collectLoggedInstants,
  dueInvitations,
  letGoInvitation,
  loadInvitations,
  snoozeInvitation,
  type DueInvitation,
} from "../invitations"
import { localTimeZone, zonedClock } from "../zonedTime"

interface Props {
  now: Date
  showCard: boolean
}

export default function InvitationHost({ now, showCard }: Props) {
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const refresh = () => setRevision((value) => value + 1)
    window.addEventListener(INVITATIONS_EVENT, refresh)
    window.addEventListener(NOTED_EVENT, refresh)
    return () => {
      window.removeEventListener(INVITATIONS_EVENT, refresh)
      window.removeEventListener(NOTED_EVENT, refresh)
    }
  }, [])

  const snapshot = useMemo(() => {
    const zone = localTimeZone()
    const config = loadInvitations()
    const logged = collectLoggedInstants(now)
    return { zone, due: dueInvitations(config, now, zone, logged), config, logged, revision }
  }, [now, revision])

  useEffect(() => {
    void publishNotices(snapshot.config, snapshot.due, now, snapshot.zone, snapshot.logged)
  }, [snapshot, now])

  if (!showCard || snapshot.due.length === 0) return null

  return (
    <div className="invite-stack" aria-live="polite">
      {snapshot.due.map((item) => (
        <InvitationCard key={item.invitation.id} item={item} now={now} timeZone={snapshot.zone} />
      ))}
    </div>
  )
}

function InvitationCard({ item, now, timeZone }: { item: DueInvitation; now: Date; timeZone: string }) {
  const snooze = () => snoozeInvitation(item.invitation.id, new Date(now.getTime() + SNOOZE_MS))
  const letGo = () => {
    try {
      letGoInvitation(item.invitation.id, zonedClock(now, timeZone).date)
    } catch {
      letGoInvitation(item.invitation.id, now.toISOString().slice(0, 10))
    }
  }

  return (
    <aside className="invite-card" data-testid="invitation-card" aria-label="Gentle invitation">
      <p className="invite-kicker">If you'd like</p>
      <p className="invite-message">{item.message}</p>
      <div className="invite-actions">
        <button type="button" className="btn" onClick={snooze} data-testid="invitation-snooze">
          Snooze an hour
        </button>
        <button type="button" className="btn" onClick={letGo} data-testid="invitation-let-go">
          Let go for today
        </button>
      </div>
    </aside>
  )
}
