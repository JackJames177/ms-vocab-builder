import { describe, expect, it } from 'vitest'
import {
  INITIAL_EASE,
  MAX_EASE,
  MIN_EASE,
  isCorrect,
  isMature,
  schedule,
} from './scheduler'
import { DEFAULT_SETTINGS } from './store'
import type { Grade, Settings, WordProgress } from './types'

const TODAY = '2026-07-23'
const S: Settings = DEFAULT_SETTINGS

/** Grade a word repeatedly, starting from new. */
function run(grades: Grade[], settings: Settings = S): WordProgress {
  let p: WordProgress | null = null
  let day = TODAY
  for (const g of grades) {
    p = schedule(p, g, day, settings)
    day = p.due // study each review exactly on its due date
  }
  return p!
}

describe('first sight of a word', () => {
  it('good schedules it for tomorrow', () => {
    const p = schedule(null, 'good', TODAY, S)
    expect(p.intervalDays).toBe(1)
    expect(p.due).toBe('2026-07-24')
    expect(p.reps).toBe(1)
    expect(p.ease).toBe(INITIAL_EASE)
  })

  it('easy skips ahead three days', () => {
    expect(schedule(null, 'easy', TODAY, S).intervalDays).toBe(3)
  })

  it('again is not counted as a lapse', () => {
    // Not knowing a word you have never seen is the expected case, not
    // forgetting. Counting it would make every new word look like a leech.
    const p = schedule(null, 'again', TODAY, S)
    expect(p.lapses).toBe(0)
    expect(p.intervalDays).toBe(1)
  })

  it('never leaves a new word due the same day', () => {
    const grades: Grade[] = ['again', 'hard', 'good', 'easy']
    for (const g of grades) {
      expect(schedule(null, g, TODAY, S).intervalDays).toBeGreaterThan(0)
    }
  })
})

describe('interval growth', () => {
  it('walks the early steps 1 → 3 → 8', () => {
    expect(run(['good']).intervalDays).toBe(1)
    expect(run(['good', 'good']).intervalDays).toBe(3)
    expect(run(['good', 'good', 'good']).intervalDays).toBe(8) // round(3 × 2.5)
  })

  it('grows hard more slowly than good', () => {
    const base = run(['good', 'good', 'good'])
    const hard = schedule(base, 'hard', base.due, S)
    const good = schedule(base, 'good', base.due, S)
    expect(hard.intervalDays).toBeLessThan(good.intervalDays)
  })

  it('grows easy faster than good', () => {
    const base = run(['good', 'good', 'good'])
    const easy = schedule(base, 'easy', base.due, S)
    const good = schedule(base, 'good', base.due, S)
    expect(easy.intervalDays).toBeGreaterThan(good.intervalDays)
  })

  it('caps the interval so no word outruns the exam horizon', () => {
    const p = run(Array<Grade>(30).fill('easy'))
    expect(p.intervalDays).toBe(S.maxIntervalDays)
  })

  it('respects a shortened cap', () => {
    const tight: Settings = { ...S, maxIntervalDays: 14 }
    const p = run(Array<Grade>(20).fill('good'), tight)
    expect(p.intervalDays).toBe(14)
  })
})

describe('forgetting', () => {
  it('resets a mature word and records the lapse', () => {
    const mature = run(['good', 'good', 'good', 'good'])
    expect(mature.intervalDays).toBeGreaterThan(14)

    const lapsed = schedule(mature, 'again', mature.due, S)
    expect(lapsed.intervalDays).toBe(1)
    expect(lapsed.reps).toBe(0)
    expect(lapsed.lapses).toBe(1)
    expect(lapsed.ease).toBeLessThan(mature.ease)
  })

  it('rebuilds from the early steps after a lapse', () => {
    const lapsed = run(['good', 'good', 'good', 'again'])
    const next = schedule(lapsed, 'good', lapsed.due, S)
    expect(next.intervalDays).toBe(1)
  })
})

describe('ease bounds', () => {
  it('never drops below the floor', () => {
    const p = run(Array<Grade>(20).fill('again'))
    expect(p.ease).toBe(MIN_EASE)
  })

  it('never rises above the ceiling', () => {
    const p = run(Array<Grade>(20).fill('easy'))
    expect(p.ease).toBe(MAX_EASE)
  })

  it('stays at two decimal places', () => {
    // Repeated ±0.15 on a float otherwise drifts to values like 2.6500000000000004.
    let p = run(['good'])
    for (let i = 0; i < 12; i++) {
      p = schedule(p, i % 2 === 0 ? 'easy' : 'hard', p.due, S)
      expect(p.ease).toBe(Math.round(p.ease * 100) / 100)
    }
  })
})

describe('purity', () => {
  it('does not mutate the progress it is given', () => {
    const before = run(['good', 'good'])
    const snapshot = { ...before }
    schedule(before, 'again', before.due, S)
    expect(before).toEqual(snapshot)
  })

  it('returns the same result for the same inputs', () => {
    const p = run(['good', 'good'])
    expect(schedule(p, 'good', TODAY, S)).toEqual(schedule(p, 'good', TODAY, S))
  })

  it('reads the day from its argument, not the clock', () => {
    const p = schedule(null, 'good', '2030-01-01', S)
    expect(p.due).toBe('2030-01-02')
    expect(p.lastReviewed).toBe('2030-01-01')
  })
})

describe('classification', () => {
  it('treats everything but again as recalled', () => {
    expect(isCorrect('again')).toBe(false)
    expect(isCorrect('hard')).toBe(true)
    expect(isCorrect('good')).toBe(true)
    expect(isCorrect('easy')).toBe(true)
  })

  it('marks a word mature at three weeks out', () => {
    expect(isMature({ ...run(['good']), intervalDays: 20 })).toBe(false)
    expect(isMature({ ...run(['good']), intervalDays: 21 })).toBe(true)
  })
})
