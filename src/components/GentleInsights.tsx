import { useMemo, useState } from "react"
import { todayIso } from "../days"
import { buildInsights } from "../insights"
import { loadCheckIns, loadTrackedQuestions } from "../tracked"

export default function GentleInsights() {
  const [today] = useState(() => todayIso(new Date()))
  const report = useMemo(() => {
    const entries = loadCheckIns()
    return buildInsights({
      morning: entries.morning,
      evening: entries.evening,
      questions: loadTrackedQuestions(),
      today,
    })
  }, [today])

  return (
    <section className="insight-page" data-testid="insights-view">
      <h2>Noticing</h2>
      <p className="insight-lede">
        Soft guesses from the check-ins on this device. Not a grade, and nothing is sent away.
      </p>
      <p
        className="insight-quiet"
        data-testid={report.status === "not-enough" ? "insights-empty" : "insights-status"}
      >
        {report.message}
      </p>
      {report.insights.length > 0 && (
        <ul className="insight-list">
          {report.insights.map((insight) => (
            <li key={insight.id}>{insight.text}</li>
          ))}
        </ul>
      )}
    </section>
  )
}
