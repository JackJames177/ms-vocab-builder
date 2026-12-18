import { describe, expect, it } from 'vitest'
import { currentStreak, longestStreak } from './streak'
import type { SessionRecord } from './types'

const TODAY = '2026-07-23'

function studied(...dates: string[]): SessionRecord[] {
  return dates.map((date) => ({ date, reviewed: 12, correct: 10, newIntroduced: 2 }))
}

describe('currentStreak', () => {
  it('is zero with no history', () => {
    expect(currentStreak([], TODAY)).toBe(0)
  })

  it('counts today alone as one', () => {
    expect(currentStreak(studied(TODAY), TODAY)).toBe(1)
  })

  it('counts consecutive days back from today', () => {
    expect(currentStreak(studied('2026-07-21', '2026-07-22', TODAY), TODAY)).toBe(3)
  })

  it('keeps the streak alive before the first review of the day', () => {
    // At 9am you have not studied yet. Showing 0 would punish the user for a
    // day that is not over, right where the number is supposed to motivate.
    expect(currentStreak(studied('2026-07-21', '2026-07-22'), TODAY)).toBe(2)
  })

  it('breaks after a full missed day', () => {
    expect(currentStreak(studied('2026-07-20', '2026-07-21'), TODAY)).toBe(0)
  })

  it('stops at the first gap', () => {
    expect(currentStreak(studied('2026-07-19', '2026-07-22', TODAY), TODAY)).toBe(2)
  })

  it('ignores a day that was opened but not studied', () => {
    const sessions: SessionRecord[] = [
      ...studied('2026-07-21'),
      { date: '2026-07-22', reviewed: 0, correct: 0, newIntroduced: 0 },
      ...studied(TODAY),
    ]
    expect(currentStreak(sessions, TODAY)).toBe(1)
  })

  it('survives a month boundary', () => {
    expect(currentStreak(studied('2026-06-30', '2026-07-01'), '2026-07-01')).toBe(2)
  })
})

describe('longestStreak', () => {
  it('is zero with no history', () => {
    expect(longestStreak([])).toBe(0)
  })

  it('finds the best run, not the current one', () => {
    const sessions = studied(
      '2026-07-01',
      '2026-07-02',
      '2026-07-03',
      '2026-07-04',
      '2026-07-20',
      TODAY,
    )
    expect(longestStreak(sessions)).toBe(4)
  })

  it('does not depend on input order', () => {
    const sessions = studied(TODAY, '2026-07-21', '2026-07-22')
    expect(longestStreak(sessions)).toBe(3)
  })
})
