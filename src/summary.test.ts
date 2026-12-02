import { describe, expect, it } from 'vitest'
import { addDays, lastFourWeeks, resolveRange } from './days'
import { buildSummary } from './summary'
import type { StoredDay, TrackedQuestion } from './readings'

function day(date: string, values: Record<string, unknown>): StoredDay {
  return { date, values }
}

function question(partial: Pick<TrackedQuestion, 'id' | 'label' | 'when' | 'type'> & Partial<TrackedQuestion>): TrackedQuestion {
  return {
    section: partial.section ?? 'Mood & Energy',
    min: partial.min ?? null,
    max: partial.max ?? null,
    ...partial,
  }
}

const mood = question({ id: 'averageMood', label: 'Average Mood', when: 'evening', type: 'slider', min: -5, max: 5 })
const morningMood = question({ id: 'morningMood', label: 'Morning Mood', when: 'morning', type: 'slider', min: -5, max: 5 })
const stress = question({ id: 'stress', label: 'Stress', when: 'evening', type: 'slider', section: 'Mood & Energy', min: 0, max: 4 })
const sleep = question({ id: 'sleepHours', label: 'Sleep hours', when: 'morning', type: 'number', section: 'Sleep Schedule', min: 0, max: 24 })
const bed = question({ id: 'bedTime', label: 'Bed time', when: 'morning', type: 'number', section: 'Sleep Schedule', min: 0, max: 24 })
const notes = question({ id: 'notes', label: 'Notes', when: 'evening', type: 'textarea', section: 'Notes' })
const tags = question({ id: 'dayTags', label: 'Day tags', when: 'evening', type: 'text', section: 'Notes' })

const questions = [morningMood, sleep, bed, mood, stress, notes, tags]

describe('summary range', () => {
  it('defaults to the last four weeks, including today', () => {
    expect(lastFourWeeks('2026-12-02')).toEqual({ start: '2026-11-05', end: '2026-12-02' })
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29')
  })

  it('uses a since-date when it is on or before today', () => {
    expect(resolveRange('since', '2026-10-01', '2026-12-02')).toEqual({ start: '2026-10-01', end: '2026-12-02' })
    expect(resolveRange('since', '2026-12-03', '2026-12-02')).toEqual(lastFourWeeks('2026-12-02'))
    expect(resolveRange('since', 'soon', '2026-12-02')).toEqual(lastFourWeeks('2026-12-02'))
    expect(resolveRange('four-weeks', '2026-01-01', '2026-12-02')).toEqual(lastFourWeeks('2026-12-02'))
  })
})

describe('summary aggregation', () => {
  const range = { start: '2026-11-05', end: '2026-12-02' }

  it('keeps days inside the range, including both ends', () => {
    const model = buildSummary({
      morning: [day('2026-11-05', { sleepHours: 8 })],
      evening: [
        day('2026-11-04', { averageMood: 5, notes: 'too early' }),
        day('2026-12-02', { averageMood: 1, notes: 'edge' }),
        day('2026-12-03', { averageMood: 5, notes: 'too late' }),
      ],
      questions,
      range,
    })
    expect(model.dayCount).toBe(2)
    expect(model.moodPoints.map((point) => point.date)).toEqual(['2026-12-02'])
    expect(model.averages.find((item) => item.id === 'sleepHours')?.count).toBe(1)
  })

  it('prefers evening mood and falls back to morning', () => {
    const model = buildSummary({
      morning: [
        day('2026-11-10', { morningMood: -4, otherSleepNotes: 'woke early' }),
        day('2026-11-11', { morningMood: 2 }),
      ],
      evening: [day('2026-11-10', { averageMood: 3, notes: 'settled later' })],
      questions,
      range,
    })
    expect(model.moodPoints).toEqual([
      { date: '2026-11-10', mood: 3, source: 'evening' },
      { date: '2026-11-11', mood: 2, source: 'morning' },
    ])
  })

  it('averages tracked scales and skips untouched zeros', () => {
    const model = buildSummary({
      morning: [
        day('2026-11-10', { sleepHours: 7, bedTime: 22, morningMood: 0 }),
        day('2026-11-11', { sleepHours: 8, bedTime: 23, morningMood: 0 }),
      ],
      evening: [
        day('2026-11-10', { averageMood: 0, stress: 0 }),
        day('2026-11-11', { averageMood: 0, stress: 0 }),
      ],
      questions,
      range,
    })
    const sleepAvg = model.averages.find((item) => item.id === 'sleepHours')
    const bedAvg = model.averages.find((item) => item.id === 'bedTime')
    const moodAvg = model.averages.find((item) => item.id === 'averageMood')
    expect(sleepAvg).toMatchObject({ average: 7.5, count: 2, section: 'Sleep Schedule' })
    expect(bedAvg).toMatchObject({ average: 22.5, count: 2 })
    expect(moodAvg).toMatchObject({ average: 0, count: 2 })
    expect(model.averages.some((item) => item.id === 'stress')).toBe(false)
    expect(model.averages.some((item) => item.id === 'morningMood')).toBe(true)
  })

  it('ignores text and non-finite values', () => {
    const model = buildSummary({
      morning: [],
      evening: [day('2026-11-10', { averageMood: '4', stress: Number.NaN, notes: 12 })],
      questions,
      range,
    })
    expect(model.moodPoints).toEqual([])
    expect(model.averages).toEqual([])
    expect(model.dayCount).toBe(1)
  })

  it('lists lighter and heavier days with their notes', () => {
    const model = buildSummary({
      morning: [day('2026-11-12', { otherSleepNotes: 'thin sleep' })],
      evening: [
        day('2026-11-10', { averageMood: 4, notes: 'quiet garden walk' }),
        day('2026-11-11', { averageMood: 4, notes: 'another garden hour' }),
        day('2026-11-12', { averageMood: -4, notes: 'a heavy afternoon' }),
        day('2026-11-13', { averageMood: -3, notes: 'still heavy' }),
        day('2026-11-14', { averageMood: 0, notes: 'ordinary' }),
      ],
      questions,
      range,
    })
    expect(model.lighterDays.map((item) => item.date)).toEqual(['2026-11-10', '2026-11-11'])
    expect(model.lighterDays[0]?.note).toBe('quiet garden walk')
    expect(model.heavierDays.map((item) => [item.date, item.note])).toEqual([
      ['2026-11-12', 'a heavy afternoon\nthin sleep'],
      ['2026-11-13', 'still heavy'],
    ])
    expect(model.lighterDays.some((item) => item.date === '2026-11-14')).toBe(false)
    expect(model.heavierDays.some((item) => item.date === '2026-11-14')).toBe(false)
  })

  it('does not invent contrast when days sit near each other', () => {
    const model = buildSummary({
      morning: [],
      evening: [
        day('2026-11-10', { averageMood: 0 }),
        day('2026-11-11', { averageMood: 1 }),
        day('2026-11-12', { averageMood: -1 }),
      ],
      questions,
      range,
    })
    expect(model.lighterDays).toEqual([])
    expect(model.heavierDays).toEqual([])
  })

  it('keeps at most three days on each side', () => {
    const evenings = [4, 5, 4, 3, -4, -5, -3, -2].map((value, index) =>
      day(`2026-11-${String(10 + index).padStart(2, '0')}`, { averageMood: value, notes: 'note' }),
    )
    const model = buildSummary({ morning: [], evening: evenings, questions, range })
    expect(model.lighterDays).toHaveLength(3)
    expect(model.heavierDays).toHaveLength(3)
    expect(model.lighterDays[0]?.mood).toBe(5)
    expect(model.heavierDays[0]?.mood).toBe(-5)
  })

  it('clips a very long note', () => {
    const model = buildSummary({
      morning: [],
      evening: [
        day('2026-11-10', { averageMood: 4, notes: 'g'.repeat(500) }),
        day('2026-11-11', { averageMood: 0 }),
      ],
      questions,
      range,
    })
    expect(model.lighterDays[0]?.note.endsWith('…')).toBe(true)
    expect(model.lighterDays[0]?.note.length).toBeLessThanOrEqual(400)
  })

  it('reports a recurring factor, repeated words, and tags', () => {
    const model = buildSummary({
      morning: [],
      evening: [
        day('2026-11-10', { averageMood: 1, stress: 4, notes: 'quiet garden walk', dayTags: 'rain, noise' }),
        day('2026-11-11', { averageMood: 1, stress: 4, notes: 'another garden hour', dayTags: 'visit, rain' }),
        day('2026-11-12', { averageMood: 1, stress: 4, notes: 'plain', dayTags: 'visit' }),
        day('2026-11-13', { averageMood: 1, stress: 1, notes: 'simple', dayTags: 'once' }),
      ],
      questions,
      range,
    })
    expect(model.recurring.find((item) => item.id === 'factor-stress')?.text).toBe(
      'Stress sat toward the higher side on 3 of 4 days.',
    )
    expect(model.recurring.find((item) => item.id === 'words')?.text).toBe(
      'Words that come up more than once: garden.',
    )
    expect(model.recurring.find((item) => item.id === 'tags')?.text).toBe(
      'Tags that come up more than once: rain, visit.',
    )
  })

  it('does not treat a clock time or a single day as a recurring factor', () => {
    const model = buildSummary({
      morning: [
        day('2026-11-10', { bedTime: 23 }),
        day('2026-11-11', { bedTime: 23 }),
        day('2026-11-12', { bedTime: 23 }),
      ],
      evening: [day('2026-11-10', { stress: 4, notes: 'garden' })],
      questions,
      range,
    })
    expect(model.recurring.some((item) => item.text.toLowerCase().includes('bed'))).toBe(false)
    expect(model.recurring.some((item) => item.id === 'factor-stress')).toBe(false)
    expect(model.recurring.some((item) => item.id === 'words')).toBe(false)
  })

  it('does not repeat the mood chart as a factor', () => {
    const model = buildSummary({
      morning: [10, 11, 12, 13].map((dayNumber) => day(`2026-11-${dayNumber}`, { morningMood: -4 })),
      evening: [10, 11, 12, 13].map((dayNumber) => day(`2026-11-${dayNumber}`, { averageMood: 4 })),
      questions,
      range,
    })
    expect(model.recurring.some((item) => item.id === 'factor-averageMood' || item.id === 'factor-morningMood')).toBe(false)
  })

  it('returns an empty picture when nothing is in range', () => {
    const model = buildSummary({
      morning: [],
      evening: [day('2026-01-01', { averageMood: 4, notes: 'old' })],
      questions,
      range,
    })
    expect(model.dayCount).toBe(0)
    expect(model.moodPoints).toEqual([])
    expect(model.averages).toEqual([])
    expect(model.lighterDays).toEqual([])
    expect(model.heavierDays).toEqual([])
    expect(model.recurring).toEqual([])
  })
})
