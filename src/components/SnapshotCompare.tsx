import { formatLong } from "../days"
import { formatScore, type MoodSnapshot } from "../letters/snapshot"

function Column({ title, snapshot }: { title: string; snapshot: MoodSnapshot | null }) {
  return (
    <div className="snapshot-column">
      <h3>{title}</h3>
      {snapshot ? (
        <>
          <p className="meta">{snapshot.kind === "evening" ? "Evening" : "Morning"} · {formatLong(snapshot.date)}</p>
          {snapshot.archetypeName ? (
            <p className="snapshot-name">
              {snapshot.archetypeEmoji} {snapshot.archetypeName}
            </p>
          ) : null}
          <p>Mood {formatScore(snapshot.mood)}</p>
          <p>Energy {formatScore(snapshot.energy)}</p>
          {snapshot.note ? <p className="snapshot-note">{snapshot.note}</p> : null}
        </>
      ) : (
        <p className="quiet">Nothing saved for this day. That's all right.</p>
      )}
    </div>
  )
}

export function SnapshotCompare({ then, today }: { then: MoodSnapshot | null; today: MoodSnapshot | null }) {
  if (!then && !today) return null
  return (
    <div className="snapshot-compare" data-testid="snapshot-compare">
      <Column title="Then" snapshot={then} />
      <Column title="Today" snapshot={today} />
    </div>
  )
}
