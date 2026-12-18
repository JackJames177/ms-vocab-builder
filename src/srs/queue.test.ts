import { describe, expect, it } from 'vitest'
import {
  buildQueue,
  budgetRemaining,
  extraNewWords,
  newRemaining,
  overflowReviews,
  practicePool,
} from './queue'
import { DEFAULT_SETTINGS } from './store'
import { MATURE_INTERVAL_DAYS } from './scheduler'
import type { SessionRecord, Settings, WordId, WordProgress } from './types'

const TODAY = '2026-07-23'
const S: Settings = DEFAULT_SETTINGS

function progressDue(due: string): WordProgress {
  return { ease: 2.5, intervalDays: 3, due, reps: 2, lapses: 0, lastReviewed: '2026-07-20' }
}

function session(date: string, newIntroduced: number): SessionRecord {
  return { date, reviewed: newIntroduced, correct: newIntroduced, newIntroduced }
}

describe('newRemaining', () => {
  it('offers the full cap on a fresh day', () => {
    expect(newRemaining([], S, TODAY)).toBe(S.newPerDay)
  })

  it('subtracts words already introduced today', () => {
    expect(newRemaining([session(TODAY, 4)], S, TODAY)).toBe(S.newPerDay - 4)
  })

  it('ignores other days', () => {
    expect(newRemaining([session('2026-07-22', 10)], S, TODAY)).toBe(S.newPerDay)
  })

  it('never goes negative if the cap is lowered mid-day', () => {
    const lowered: Settings = { ...S, newPerDay: 3 }
    expect(newRemaining([session(TODAY, 8)], lowered, TODAY)).toBe(0)
  })
})

describe('buildQueue', () => {
  const wordIds: WordId[] = ['a', 'b', 'c', 'd', 'e']

  it('includes only words whose due date has arrived', () => {
    const q = buildQueue({
      wordIds,
      progress: {
        a: progressDue('2026-07-21'),
        b: progressDue(TODAY),
        c: progressDue('2026-07-25'),
      },
      sessions: [],
      settings: S,
      today: TODAY,
    })
    expect(q.due).toEqual(['a', 'b'])
  })

  it('puts the most overdue word first', () => {
    const q = buildQueue({
      wordIds: ['a', 'b', 'c'],
      progress: {
        a: progressDue(TODAY),
        b: progressDue('2026-07-19'),
        c: progressDue('2026-07-21'),
      },
      sessions: [],
      settings: S,
      today: TODAY,
    })
    expect(q.due).toEqual(['b', 'c', 'a'])
  })

  it('takes unseen words up to the daily cap', () => {
    const q = buildQueue({
      wordIds,
      progress: {},
      sessions: [],
      settings: { ...S, newPerDay: 3 },
      today: TODAY,
    })
    expect(q.fresh).toEqual(['a', 'b', 'c'])
  })

  it('stops introducing once the cap is spent', () => {
    const q = buildQueue({
      wordIds,
      progress: {},
      sessions: [session(TODAY, 10)],
      settings: S,
      today: TODAY,
    })
    expect(q.fresh).toEqual([])
    expect(q.order).toEqual([])
  })

  it('spreads new words through the reviews rather than bunching them', () => {
    const q = buildQueue({
      wordIds: ['r1', 'r2', 'r3', 'r4', 'n1', 'n2'],
      progress: {
        r1: progressDue(TODAY),
        r2: progressDue(TODAY),
        r3: progressDue(TODAY),
        r4: progressDue(TODAY),
      },
      sessions: [],
      settings: S,
      today: TODAY,
    })
    expect(q.order).toEqual(['r1', 'r2', 'n1', 'r3', 'r4', 'n2'])
  })

  it('studies every queued word exactly once', () => {
    const q = buildQueue({
      wordIds,
      progress: { a: progressDue(TODAY), b: progressDue(TODAY) },
      sessions: [],
      settings: S,
      today: TODAY,
    })
    expect(q.order).toHaveLength(q.due.length + q.fresh.length)
    expect(new Set(q.order).size).toBe(q.order.length)
    expect([...q.order].sort()).toEqual([...q.due, ...q.fresh].sort())
  })

  it('returns an empty queue when nothing is due and nothing is new', () => {
    const q = buildQueue({
      wordIds: ['a'],
      progress: { a: progressDue('2026-08-01') },
      sessions: [],
      settings: S,
      today: TODAY,
    })
    expect(q.order).toEqual([])
  })
})

describe('extraNewWords (learn more today)', () => {
  const ids: WordId[] = ['a', 'b', 'c', 'd', 'e']

  it('takes the next unseen words in introduction order', () => {
    expect(extraNewWords(ids, { a: progressDue(TODAY), b: progressDue(TODAY) }, 2)).toEqual([
      'c',
      'd',
    ])
  })

  it('ignores the daily cap entirely', () => {
    // buildQueue would stop at newPerDay; this does not — that's the point.
    expect(extraNewWords(ids, {}, 4)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('returns fewer than requested when the deck runs out', () => {
    expect(extraNewWords(ids, { a: progressDue(TODAY), b: progressDue(TODAY), c: progressDue(TODAY) }, 10)).toEqual(
      ['d', 'e'],
    )
  })

  it('returns empty once every word has been seen', () => {
    const allSeen = Object.fromEntries(ids.map((id) => [id, progressDue(TODAY)]))
    expect(extraNewWords(ids, allSeen, 5)).toEqual([])
  })
})

describe('practicePool (drill without rescheduling)', () => {
  const ids: WordId[] = ['a', 'b', 'c', 'd']

  function mature(): WordProgress {
    return {
      ease: 2.5,
      intervalDays: MATURE_INTERVAL_DAYS,
      due: '2026-09-01',
      reps: 6,
      lapses: 0,
      lastReviewed: TODAY,
    }
  }

  it('includes seen words that are not yet mastered', () => {
    expect(practicePool(ids, { a: progressDue(TODAY), b: progressDue(TODAY) }, 10)).toEqual(['a', 'b'])
  })

  it('excludes never-seen words', () => {
    // Nothing to practice if you have not studied it yet.
    expect(practicePool(ids, { a: progressDue(TODAY) }, 10)).toEqual(['a'])
  })

  it('excludes mastered words', () => {
    expect(practicePool(ids, { a: progressDue(TODAY), b: mature() }, 10)).toEqual(['a'])
  })

  it('caps the session size', () => {
    const many = Object.fromEntries(ids.map((id) => [id, progressDue(TODAY)]))
    expect(practicePool(ids, many, 2)).toEqual(['a', 'b'])
  })

  it('is empty for a deck with nothing in progress', () => {
    expect(practicePool(ids, {}, 10)).toEqual([])
  })
})

describe('budgetRemaining', () => {
  it('offers the full budget on a fresh day', () => {
    expect(budgetRemaining([], S, TODAY)).toBe(S.maxCardsPerDay)
  })

  it('subtracts cards already studied today', () => {
    const done: SessionRecord = { date: TODAY, reviewed: 12, correct: 10, newIntroduced: 4 }
    expect(budgetRemaining([done], S, TODAY)).toBe(S.maxCardsPerDay - 12)
  })

  it('counts gradings, so a lapsed word costs what it actually costs', () => {
    // 8 words but 11 gradings (3 failures re-shown) spends 11 of the budget.
    const done: SessionRecord = { date: TODAY, reviewed: 11, correct: 8, newIntroduced: 8 }
    expect(budgetRemaining([done], S, TODAY)).toBe(S.maxCardsPerDay - 11)
  })

  it('never goes negative when the budget is lowered mid-day', () => {
    const done: SessionRecord = { date: TODAY, reviewed: 50, correct: 45, newIntroduced: 10 }
    expect(budgetRemaining([done], { ...S, maxCardsPerDay: 20 }, TODAY)).toBe(0)
  })

  it('ignores other days', () => {
    const done: SessionRecord = { date: '2026-07-22', reviewed: 30, correct: 28, newIntroduced: 10 }
    expect(budgetRemaining([done], S, TODAY)).toBe(S.maxCardsPerDay)
  })
})

describe('buildQueue — daily budget', () => {
  const ids: WordId[] = Array.from({ length: 60 }, (_, i) => `w${String(i).padStart(2, '0')}`)

  function allDue(n: number): Record<WordId, WordProgress> {
    return Object.fromEntries(ids.slice(0, n).map((id) => [id, progressDue(TODAY)]))
  }

  it('caps the session at the daily budget', () => {
    const q = buildQueue({
      wordIds: ids,
      progress: allDue(50),
      sessions: [],
      settings: { ...S, maxCardsPerDay: 30 },
      today: TODAY,
    })
    expect(q.order).toHaveLength(30)
  })

  it('gives reviews priority over new words', () => {
    // 30 due against a 30 budget leaves no room for new words at all.
    const q = buildQueue({
      wordIds: ids,
      progress: allDue(30),
      sessions: [],
      settings: { ...S, maxCardsPerDay: 30, newPerDay: 10 },
      today: TODAY,
    })
    expect(q.due).toHaveLength(30)
    expect(q.fresh).toEqual([])
  })

  it('fills leftover budget with new words', () => {
    const q = buildQueue({
      wordIds: ids,
      progress: allDue(22),
      sessions: [],
      settings: { ...S, maxCardsPerDay: 30, newPerDay: 10 },
      today: TODAY,
    })
    expect(q.due).toHaveLength(22)
    expect(q.fresh).toHaveLength(8) // 30 - 22, not the full 10
  })

  it('still respects the new-word cap when budget is plentiful', () => {
    const q = buildQueue({
      wordIds: ids,
      progress: {},
      sessions: [],
      settings: { ...S, maxCardsPerDay: 50, newPerDay: 10 },
      today: TODAY,
    })
    expect(q.fresh).toHaveLength(10)
  })

  it('reports deferred reviews rather than dropping them silently', () => {
    const q = buildQueue({
      wordIds: ids,
      progress: allDue(45),
      sessions: [],
      settings: { ...S, maxCardsPerDay: 30 },
      today: TODAY,
    })
    expect(q.deferred).toBe(15)
  })

  it('defers the least overdue words, keeping the most urgent', () => {
    const q = buildQueue({
      wordIds: ['a', 'b', 'c'],
      progress: {
        a: progressDue(TODAY),
        b: progressDue('2026-07-19'), // most overdue
        c: progressDue('2026-07-21'),
      },
      sessions: [],
      settings: { ...S, maxCardsPerDay: 2 },
      today: TODAY,
    })
    expect(q.due).toEqual(['b', 'c'])
    expect(q.deferred).toBe(1)
  })

  it('shrinks as the day is spent', () => {
    const done: SessionRecord = { date: TODAY, reviewed: 25, correct: 22, newIntroduced: 5 }
    const q = buildQueue({
      wordIds: ids,
      progress: allDue(50),
      sessions: [done],
      settings: { ...S, maxCardsPerDay: 30 },
      today: TODAY,
    })
    expect(q.order).toHaveLength(5) // 30 - 25
  })

  it('serves nothing once the budget is spent', () => {
    const done: SessionRecord = { date: TODAY, reviewed: 30, correct: 28, newIntroduced: 10 }
    const q = buildQueue({
      wordIds: ids,
      progress: allDue(50),
      sessions: [done],
      settings: { ...S, maxCardsPerDay: 30 },
      today: TODAY,
    })
    expect(q.order).toEqual([])
    expect(q.deferred).toBe(50)
  })
})

describe('overflowReviews (continue past the budget)', () => {
  const ids: WordId[] = Array.from({ length: 40 }, (_, i) => `w${String(i).padStart(2, '0')}`)
  const progress = Object.fromEntries(ids.map((id) => [id, progressDue(TODAY)]))

  it('returns the reviews the budget held back', () => {
    const got = overflowReviews(ids, progress, [], { ...S, maxCardsPerDay: 30 }, TODAY, 20)
    expect(got).toHaveLength(10) // 40 due - 30 budget
    expect(got[0]).toBe('w30') // picks up exactly where the session stopped
  })

  it('respects its own cap so the follow-up session stays bounded', () => {
    const got = overflowReviews(ids, progress, [], { ...S, maxCardsPerDay: 5 }, TODAY, 10)
    expect(got).toHaveLength(10)
  })

  it('is empty when nothing was deferred', () => {
    expect(overflowReviews(ids, progress, [], { ...S, maxCardsPerDay: 100 }, TODAY, 20)).toEqual([])
  })

  it('does not overlap with what the session already served', () => {
    const settings = { ...S, maxCardsPerDay: 30 }
    const q = buildQueue({ wordIds: ids, progress, sessions: [], settings, today: TODAY })
    const overflow = overflowReviews(ids, progress, [], settings, TODAY, 20)
    expect(q.due.filter((id) => overflow.includes(id))).toEqual([])
  })
})
