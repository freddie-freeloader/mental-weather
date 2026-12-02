import { useMemo, useState } from "react"
import { formatLong, formatOneDecimal, resolveRange, todayIso } from "../days"
import { PansyMark } from "./PansyMark"
import MoodChart from "./MoodChart"
import { loadCheckIns, loadTrackedQuestions } from "../tracked"
import { buildSummary, type DimensionAverage, type NotableDay, type SummaryModel } from "../summary"

const VISIT_NOTE_KEY = "ophelia-pansies-visit-note"

type RangeMode = "four-weeks" | "since"

function readVisitNote(): string {
  try {
    return localStorage.getItem(VISIT_NOTE_KEY) ?? ""
  } catch {
    return ""
  }
}

export default function TherapistSummary() {
  const [today] = useState(() => todayIso(new Date()))
  const [mode, setMode] = useState<RangeMode>("four-weeks")
  const [since, setSince] = useState("")
  const [note, setNote] = useState(readVisitNote)
  const model = useMemo(() => {
    const entries = loadCheckIns()
    return buildSummary({
      morning: entries.morning,
      evening: entries.evening,
      questions: loadTrackedQuestions(),
      range: resolveRange(mode, since, today),
    })
  }, [mode, since, today])

  const onNote = (value: string) => {
    const next = value.slice(0, 4000)
    setNote(next)
    try {
      localStorage.setItem(VISIT_NOTE_KEY, next)
    } catch {
      return
    }
  }

  return (
    <section className="visit-page" data-testid="visit-page">
      <div className="visit-controls no-print">
        <button type="button" className="btn" aria-pressed={mode === "four-weeks"} onClick={() => setMode("four-weeks")}>
          Last 4 weeks
        </button>
        <button type="button" className="btn" aria-pressed={mode === "since"} onClick={() => setMode("since")}>
          Since a date
        </button>
        <label className="visit-since" htmlFor="visit-since">
          Since
          <input
            id="visit-since"
            type="date"
            value={since}
            max={today}
            onChange={(event) => {
              setSince(event.target.value)
              setMode("since")
            }}
          />
        </label>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          Print or save as PDF
        </button>
      </div>
      <article className="visit-sheet">
        <header className="visit-head">
          <PansyMark />
          <div>
            <p className="visit-kicker">Ophelia's Pansies</p>
            <h2>For a visit</h2>
          </div>
        </header>
        <p className="visit-range">
          {formatLong(model.range.start)} – {formatLong(model.range.end)}
        </p>
        <p className="visit-quiet">Made on this device. Nothing is sent away.</p>
        {model.dayCount === 0 ? (
          <p>There aren't any check-ins in this stretch yet.</p>
        ) : (
          <SummaryBody model={model} />
        )}
        <section className="visit-block">
          <h3>
            <label htmlFor="visit-note">Things I want to bring up</label>
          </h3>
          <textarea
            id="visit-note"
            className="visit-note-input"
            value={note}
            placeholder="Anything you might want to mention. This stays on this device."
            onChange={(event) => onNote(event.target.value)}
          />
          <div className="visit-note-print">{note.trim() ? note : " "}</div>
        </section>
      </article>
    </section>
  )
}

function SummaryBody({ model }: { model: SummaryModel }) {
  return (
    <>
      <section className="visit-block">
        <h3>Mood over time</h3>
        {model.moodPoints.length === 0 ? (
          <p>No mood was written down in this stretch.</p>
        ) : (
          <MoodChart points={model.moodPoints} />
        )}
      </section>
      <Averages items={model.averages} />
      <Notable lighter={model.lighterDays} heavier={model.heavierDays} hasMood={model.moodPoints.length > 1} />
      <Recurring notes={model.recurring} />
    </>
  )
}

function Averages({ items }: { items: DimensionAverage[] }) {
  if (items.length === 0) return null
  const groups: { section: string; items: DimensionAverage[] }[] = []
  for (const item of items) {
    const last = groups[groups.length - 1]
    if (last && last.section === item.section) last.items.push(item)
    else groups.push({ section: item.section, items: [item] })
  }
  return (
    <section className="visit-block">
      <h3>How each scale sat</h3>
      {groups.map((group) => (
        <div key={group.section} className="visit-group">
          <h4>{group.section}</h4>
          <ul>
            {group.items.map((item) => (
              <li key={item.id}>{averageSentence(item)}</li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  )
}

function averageSentence(item: DimensionAverage): string {
  const value = formatOneDecimal(item.average)
  const days = item.count === 1 ? "1 day" : `${item.count} days`
  if (item.min === null || item.max === null) return `${item.label} sat around ${value}, across ${days}.`
  return `${item.label} sat around ${value}, across ${days}. The scale runs from ${formatOneDecimal(item.min)} to ${formatOneDecimal(item.max)}.`
}

function Notable({ lighter, heavier, hasMood }: { lighter: NotableDay[]; heavier: NotableDay[]; hasMood: boolean }) {
  if (!hasMood) return null
  if (lighter.length === 0 && heavier.length === 0) {
    return (
      <section className="visit-block">
        <h3>Lighter and heavier days</h3>
        <p>No day in this stretch sits far from the others.</p>
      </section>
    )
  }
  return (
    <section className="visit-block">
      <h3>Lighter and heavier days</h3>
      <DayList title="Lighter days" days={lighter} />
      <DayList title="Heavier days" days={heavier} />
    </section>
  )
}

function DayList({ title, days }: { title: string; days: NotableDay[] }) {
  if (days.length === 0) return null
  return (
    <div className="visit-group">
      <h4>{title}</h4>
      <ul className="visit-days">
        {days.map((day) => (
          <li key={day.date}>
            <span className="visit-day-title">
              {formatLong(day.date)} · mood {formatOneDecimal(day.mood)}
            </span>
            <span className="visit-day-note">{day.note || "No note that day."}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Recurring({ notes }: { notes: SummaryModel["recurring"] }) {
  return (
    <section className="visit-block">
      <h3>What comes up more than once</h3>
      {notes.length === 0 ? (
        <p>Nothing repeats strongly in this stretch.</p>
      ) : (
        <ul>
          {notes.map((note) => (
            <li key={note.id}>{note.text}</li>
          ))}
        </ul>
      )}
    </section>
  )
}
