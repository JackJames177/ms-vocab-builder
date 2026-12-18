import { describe, expect, it } from 'vitest'
import { GRADE_BUTTONS } from './grades'
import { schedule } from '../srs/scheduler'
import { DEFAULT_SETTINGS } from '../srs/store'
import type { WordProgress } from '../srs/types'

const TODAY = '2027-01-04'

describe('grade buttons', () => {
  it('offers exactly three: Missed it, Got it, Easy', () => {
    expect(GRADE_BUTTONS.map((b) => b.label)).toEqual(['Missed it', 'Got it', 'Easy'])
  })

  it('maps them to again / good / easy and never sends hard', () => {
    expect(GRADE_BUTTONS.map((b) => b.grade)).toEqual(['again', 'good', 'easy'])
    expect(GRADE_BUTTONS.some((b) => b.grade === 'hard')).toBe(false)
  })

  it('treats Missed it as a lapse that brings the word back tomorrow', () => {
    const learned: WordProgress = {
      ease: 2.5,
      intervalDays: 8,
      due: TODAY,
      reps: 3,
      lapses: 0,
      lastReviewed: '2026-12-27',
    }
    const missed = schedule(learned, GRADE_BUTTONS[0].grade, TODAY, DEFAULT_SETTINGS)
    expect(missed.intervalDays).toBe(1)
    expect(missed.lapses).toBe(1)
  })

  // Reading left to right, the buttons must never schedule a word *sooner* —
  // a layout that put them in the wrong order would fail here.
  it('never schedules a new word sooner for a better button', () => {
    const intervals = GRADE_BUTTONS.map(
      (b) => schedule(null, b.grade, TODAY, DEFAULT_SETTINGS).intervalDays,
    )
    // A brand-new word comes back tomorrow whether it was missed or got:
    // the engine's first step is one day either way. A miss differs in that
    // it is re-shown later in the same session and lowers the word's ease.
    expect(intervals).toEqual([1, 1, 3])
  })

  it('pushes a word in review strictly further out with each button', () => {
    const inReview: WordProgress = {
      ease: 2.5,
      intervalDays: 8,
      due: TODAY,
      reps: 3,
      lapses: 0,
      lastReviewed: '2026-12-27',
    }
    const intervals = GRADE_BUTTONS.map(
      (b) => schedule(inReview, b.grade, TODAY, DEFAULT_SETTINGS).intervalDays,
    )
    expect(intervals[0]).toBeLessThan(intervals[1])
    expect(intervals[1]).toBeLessThan(intervals[2])
  })
})
