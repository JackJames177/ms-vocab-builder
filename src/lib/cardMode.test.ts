import { describe, expect, it } from 'vitest'
import { cardMode } from './cardMode'
import type { WordProgress } from '../srs/types'

const progress = (reps: number): WordProgress => ({
  ease: 2.5,
  intervalDays: 6,
  due: '2027-01-10',
  reps,
  lapses: 0,
  lastReviewed: '2027-01-04',
})
const on = { fillInBlank: true, missedThisSession: false }

describe('card mode', () => {
  it('shows a brand-new word as a flashcard', () => {
    expect(cardMode(undefined, on)).toBe('flashcard')
    expect(cardMode(null, on)).toBe('flashcard')
  })

  it('keeps a word he has recalled fewer than twice in a row as a flashcard', () => {
    // Seen once and missed: reps stays 0. Recalled once: reps 1.
    expect(cardMode(progress(0), on)).toBe('flashcard')
    expect(cardMode(progress(1), on)).toBe('flashcard')
  })

  it('asks for a word he has recalled twice in a row by fill-in', () => {
    expect(cardMode(progress(2), on)).toBe('fill')
    expect(cardMode(progress(5), on)).toBe('fill')
  })

  it('brings a word missed earlier this session back as a flashcard', () => {
    expect(cardMode(progress(3), { ...on, missedThisSession: true })).toBe('flashcard')
  })

  it('never uses fill-in when the setting is off', () => {
    expect(cardMode(progress(5), { ...on, fillInBlank: false })).toBe('flashcard')
  })
})
