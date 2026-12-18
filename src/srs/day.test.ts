import { describe, expect, it } from 'vitest'
import { addDays, dayKey, daysBetween, isOnOrBefore } from './day'

describe('dayKey', () => {
  it('returns the calendar day for an ordinary afternoon', () => {
    expect(dayKey(new Date(2026, 6, 23, 14, 30))).toBe('2026-07-23')
  })

  it('counts a late-night session as the previous study day', () => {
    // 1am Friday is the tail of Thursday's study session, not a new day.
    expect(dayKey(new Date(2026, 6, 24, 1, 0))).toBe('2026-07-23')
  })

  it('rolls over at the cutoff hour', () => {
    expect(dayKey(new Date(2026, 6, 24, 3, 59))).toBe('2026-07-23')
    expect(dayKey(new Date(2026, 6, 24, 4, 0))).toBe('2026-07-24')
  })

  it('honours a custom cutoff', () => {
    expect(dayKey(new Date(2026, 6, 24, 1, 0), 0)).toBe('2026-07-24')
  })
})

describe('addDays', () => {
  it('crosses month boundaries', () => {
    expect(addDays('2026-07-31', 1)).toBe('2026-08-01')
  })

  it('crosses year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })

  it('goes backwards', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('handles leap years', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
  })
})

describe('daysBetween', () => {
  it('measures forward and backward', () => {
    expect(daysBetween('2026-07-23', '2026-07-30')).toBe(7)
    expect(daysBetween('2026-07-30', '2026-07-23')).toBe(-7)
  })

  it('counts whole days across a DST transition', () => {
    // Spans the US spring-forward date. The elapsed time is 47 hours, so a
    // truncating implementation would report 1 day and schedule a review early.
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2)
    // And the autumn 25-hour day.
    expect(daysBetween('2026-10-31', '2026-11-02')).toBe(2)
  })
})

describe('isOnOrBefore', () => {
  it('treats the same day as due', () => {
    expect(isOnOrBefore('2026-07-23', '2026-07-23')).toBe(true)
  })

  it('sorts correctly across month digits', () => {
    expect(isOnOrBefore('2026-09-30', '2026-10-01')).toBe(true)
    expect(isOnOrBefore('2026-10-01', '2026-09-30')).toBe(false)
  })
})
