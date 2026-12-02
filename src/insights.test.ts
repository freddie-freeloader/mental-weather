import { describe, expect, it } from 'vitest'
import { addDays } from './days'
import {
  buildInsights,
  NOT_ENOUGH_MESSAGE,
  QUIET_MESSAGE,
  type InsightReport,
} from './insights'
import type { StoredDay, TrackedQuestion } from './readings'

const BANNED = /\b(always|never|must|should|streak|score|rank|missed|guilt|fail)\b/i

function evening(date: string, values: Record<string, unknown>): StoredDay {
  return { date, values }
}

function morning(date: string, values: Record<string, unknown>): StoredDay {
  return { date, values }
}

function question(partial: Pick<TrackedQuestion, 'id' | 'label' | 'when' | 'type'> & Partial<TrackedQuestion>): TrackedQuestion {
  return { section: 'Mood', min: null, max: null, ...partial }
}

const mood = question({ id: 'averageMood', label: 'Average Mood', when: 'evening', type: 'slider', min: -5, max: 5 })
const morningMood = question({ id: 'morningMood', label: 'Morning Mood', when: 'morning', type: 'slider', min: -5, max: 5 })
const stress = question({ id: 'stress', label: 'Stress', when: 'evening', type: 'slider', min: 0, max: 4 })
const sleep = question({ id: 'sleepQuality', label: 'Sleep quality', when: 'morning', type: 'slider', min: -5, max: 5 })
const bed = question({ id: 'bedTime', label: 'Bed time', when: 'morning', type: 'number', min: 0, max: 24 })

function expectGentle(report: InsightReport) {
  expect(`${report.message} ${report.insights.map((insight) => insight.text).join(' ')}`).not.toMatch(BANNED)
  for (const insight of report.insights) expect(insight.text).toMatch(/\b(seems|often)\b/)
}

describe('gentle insights', () => {
  it('waits kindly when there are only a few mood days', () => {
    const report = buildInsights({
      morning: [],
      evening: [0, 1, 2, 3, 4].map((offset) => evening(`2026-01-0${offset + 1}`, { averageMood: offset % 2 === 0 ? 5 : -5 })),
      questions: [mood],
      today: '2026-01-05',
    })
    expect(report.status).toBe('not-enough')
    expect(report.message).toBe(NOT_ENOUGH_MESSAGE)
    expect(report.insights).toEqual([])
    expectGentle(report)
  })

  it('stays quiet when enough days do not show a pattern', () => {
    const report = buildInsights({
      morning: [],
      evening: [1, 2, 3, 4, 5, 6].map((day) => evening(`2026-03-${String(day).padStart(2, '0')}`, { averageMood: 0 })),
      questions: [mood, stress],
      today: '2026-12-01',
    })
    expect(report.status).toBe('quiet')
    expect(report.message).toBe(QUIET_MESSAGE)
    expect(report.insights).toEqual([])
    expectGentle(report)
  })

  it('notices a lighter or heavier week, and skips a similar one', () => {
    const today = '2026-06-14'
    const recent = [0, -1, -2].map((offset) => addDays(today, offset))
    const prior = [-7, -8, -9].map((offset) => addDays(today, offset))
    const lighter = buildInsights({
      morning: [],
      evening: [
        ...recent.map((date) => evening(date, { averageMood: 4 })),
        ...prior.map((date) => evening(date, { averageMood: -2 })),
      ],
      questions: [mood],
      today,
    })
    expect(lighter.insights.map((insight) => insight.text)).toEqual([
      'This past week seems a little lighter than the week before.',
    ])
    expectGentle(lighter)

    const heavier = buildInsights({
      morning: [],
      evening: [
        ...recent.map((date) => evening(date, { averageMood: -2 })),
        ...prior.map((date) => evening(date, { averageMood: 4 })),
      ],
      questions: [mood],
      today,
    })
    expect(heavier.insights.map((insight) => insight.text)).toEqual([
      'This past week seems a little heavier than the week before.',
    ])

    const similar = buildInsights({
      morning: [],
      evening: [
        ...recent.map((date) => evening(date, { averageMood: 1 })),
        ...prior.map((date) => evening(date, { averageMood: 1 })),
      ],
      questions: [mood],
      today,
    })
    expect(similar.status).toBe('quiet')
    expect(similar.insights).toEqual([])
  })

  it('notices evenings and mornings when they differ, and skips a small or thin sample', () => {
    const dates = ['2026-04-01', '2026-04-02', '2026-04-03', '2026-04-04', '2026-04-05', '2026-04-06']
    const lighterEvenings = buildInsights({
      morning: dates.map((date) => morning(date, { morningMood: -2 })),
      evening: dates.map((date) => evening(date, { averageMood: 2 })),
      questions: [mood, morningMood],
      today: '2026-12-01',
    })
    expect(lighterEvenings.insights.map((insight) => insight.text)).toEqual([
      'Evenings often seem a little lighter than mornings.',
    ])
    expectGentle(lighterEvenings)

    const close = buildInsights({
      morning: dates.map((date) => morning(date, { morningMood: 0 })),
      evening: dates.map((date) => evening(date, { averageMood: 0 })),
      questions: [mood, morningMood],
      today: '2026-12-01',
    })
    expect(close.insights).toEqual([])

    const thin = buildInsights({
      morning: dates.slice(0, 4).map((date) => morning(date, { morningMood: -4 })),
      evening: dates.map((date) => evening(date, { averageMood: 4 })),
      questions: [mood, morningMood],
      today: '2026-12-01',
    })
    expect(thin.insights.some((insight) => insight.id === 'time-of-day')).toBe(false)
  })

  it('mentions a weekday only when that day repeats and stands apart', () => {
    const mondays = ['2026-01-05', '2026-01-12', '2026-01-19']
    const others = ['2026-01-06', '2026-01-07', '2026-01-08', '2026-01-09', '2026-01-13']
    const report = buildInsights({
      morning: [],
      evening: [
        ...mondays.map((date) => evening(date, { averageMood: -3 })),
        ...others.map((date) => evening(date, { averageMood: 3 })),
      ],
      questions: [mood],
      today: '2026-12-01',
    })
    expect(report.insights.map((insight) => insight.text)).toEqual([
      'Mondays often seem a little heavier than your other days.',
    ])
    expectGentle(report)

    const once = buildInsights({
      morning: [],
      evening: [
        evening('2026-01-05', { averageMood: -5 }),
        ...others.map((date) => evening(date, { averageMood: 0 })),
        evening('2026-01-14', { averageMood: 0 }),
        evening('2026-01-15', { averageMood: 0 }),
      ],
      questions: [mood],
      today: '2026-12-01',
    })
    expect(once.insights.some((insight) => insight.text.includes('Monday'))).toBe(false)
  })

  it('describes what often sits with lighter days, without ranking or using clock times', () => {
    const mondays = [
      '2026-01-05', '2026-01-12', '2026-01-19', '2026-01-26',
      '2026-02-02', '2026-02-09', '2026-02-16', '2026-02-23',
      '2026-03-02', '2026-03-09', '2026-03-16', '2026-03-23',
    ]
    const lighterDays = mondays.slice(0, 6)
    const report = buildInsights({
      morning: mondays.map((date) => morning(date, {
        sleepQuality: lighterDays.includes(date) ? 4 : -2,
        bedTime: lighterDays.includes(date) ? 23 : 1,
      })),
      evening: mondays.map((date) => evening(date, {
        averageMood: lighterDays.includes(date) ? 4 : -3,
        stress: lighterDays.includes(date) ? 0 : 4,
      })),
      questions: [mood, morningMood, sleep, stress, bed],
      today: '2026-12-01',
    })
    expect(report.insights.map((insight) => insight.text)).toEqual([
      'On lighter days, sleep quality often seems a little higher.',
      'On lighter days, stress often seems a little lower.',
    ])
    expect(report.insights.some((insight) => insight.text.toLowerCase().includes('bed'))).toBe(false)
    expectGentle(report)
  })

  it('does not guess from stray text or a single loud day', () => {
    const report = buildInsights({
      morning: [],
      evening: [
        evening('2026-05-01', { averageMood: 'high', notes: 'awful awful awful' }),
        evening('2026-05-02', { averageMood: 1 }),
      ],
      questions: [mood],
      today: '2026-05-02',
    })
    expect(report.status).toBe('not-enough')
    expect(report.insights).toEqual([])
  })
})
