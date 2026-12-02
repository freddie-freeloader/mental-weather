import { formatShort } from "../days"
import type { MoodPoint } from "../summary"

const WIDTH = 640
const HEIGHT = 220
const PAD_LEFT = 36
const PAD_RIGHT = 16
const PAD_TOP = 16
const PAD_BOTTOM = 32

interface Props {
  points: MoodPoint[]
}

export default function MoodChart({ points }: Props) {
  if (points.length === 0) return null
  const moods = points.map((point) => point.mood)
  const minY = Math.min(-5, ...moods)
  const maxY = Math.max(5, ...moods)
  const span = maxY - minY || 1
  const xFor = (index: number) => {
    if (points.length === 1) return (PAD_LEFT + WIDTH - PAD_RIGHT) / 2
    return PAD_LEFT + (index * (WIDTH - PAD_LEFT - PAD_RIGHT)) / (points.length - 1)
  }
  const yFor = (mood: number) => PAD_TOP + (1 - (mood - minY) / span) * (HEIGHT - PAD_TOP - PAD_BOTTOM)
  const line = points
    .map((point, index) => `${xFor(index).toFixed(1)},${yFor(point.mood).toFixed(1)}`)
    .join(" ")
  const first = points[0]
  const last = points[points.length - 1]
  const label = first && last
    ? `Mood over time, ${points.length} days, from ${formatShort(first.date)} to ${formatShort(last.date)}`
    : "Mood over time"
  const ticks = [maxY, 0, minY]
  const labelIndexes = tickIndexes(points.length)
  const morning = points.some((point) => point.source === "morning")
  const evening = points.some((point) => point.source === "evening")

  return (
    <figure className="mood-chart-wrap" data-testid="mood-chart">
      <svg className="mood-chart" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}>
        <title>{label}</title>
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={PAD_LEFT}
              x2={WIDTH - PAD_RIGHT}
              y1={yFor(tick)}
              y2={yFor(tick)}
              stroke={tick === 0 ? "#8a7d6c" : "#e4d9cc"}
              strokeWidth={tick === 0 ? 1.25 : 1}
            />
            <text x={PAD_LEFT - 8} y={yFor(tick) + 4} textAnchor="end" fill="#3e5146" fontSize="12">
              {tick}
            </text>
          </g>
        ))}
        <polyline fill="none" stroke="#1f4d38" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={line} />
        {points.map((point, index) => (
          <circle
            key={point.date}
            cx={xFor(index)}
            cy={yFor(point.mood)}
            r={point.source === "morning" ? 4 : 4.5}
            fill={point.source === "morning" ? "#fffaf4" : "#1f4d38"}
            stroke="#1f4d38"
            strokeWidth="2"
          />
        ))}
        {labelIndexes.map((index) => {
          const point = points[index]
          if (!point) return null
          return (
            <text key={point.date} x={xFor(index)} y={HEIGHT - 8} textAnchor="middle" fill="#3e5146" fontSize="12">
              {formatShort(point.date)}
            </text>
          )
        })}
      </svg>
      <figcaption className="mood-caption">
        Each point is that day's mood.
        {evening ? " Evening mood is used when it was written down." : ""}
        {morning ? " An open dot is a morning mood, used when there was no evening note." : ""}
      </figcaption>
    </figure>
  )
}

function tickIndexes(count: number): number[] {
  if (count <= 1) return [0]
  if (count === 2) return [0, 1]
  return [0, Math.floor((count - 1) / 2), count - 1]
}
