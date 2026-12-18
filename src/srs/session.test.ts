import { describe, expect, it } from 'vitest'
import {
  LAPSE_REINSERT_GAP,
  advance,
  completed,
  currentWord,
  formatInterval,
  isFinished,
  startSession,
} from './session'
import type { Grade } from './types'

const TEN = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']

describe('startSession', () => {
  it('queues every word and records the total', () => {
    const s = startSession(TEN)
    expect(s.queue).toEqual(TEN)
    expect(s.total).toBe(10)
    expect(currentWord(s)).toBe('a')
  })

  it('copies the order rather than aliasing it', () => {
    // The caller's queue comes from buildQueue; mutating it would desync the
    // session from the store.
    const order = ['a', 'b']
    const s = startSession(order)
    order.push('c')
    expect(s.queue).toEqual(['a', 'b'])
  })

  it('handles an empty queue', () => {
    expect(isFinished(startSession([]))).toBe(true)
    expect(currentWord(startSession([]))).toBe(null)
  })
})

describe('advance', () => {
  it('drops a recalled word from the queue', () => {
    const s = advance(startSession(TEN), 'good')
    expect(s.queue).toHaveLength(9)
    expect(currentWord(s)).toBe('b')
    expect(completed(s)).toBe(1)
  })

  it('counts hard and easy as cleared too', () => {
    for (const g of ['hard', 'easy'] as Grade[]) {
      expect(advance(startSession(TEN), g).queue).toHaveLength(9)
    }
  })

  it('puts a failed word back five cards later', () => {
    const s = advance(startSession(TEN), 'again')
    expect(s.queue).toEqual(['b', 'c', 'd', 'e', 'f', 'a', 'g', 'h', 'i', 'j'])
    expect(s.queue).toHaveLength(10)
    expect(completed(s)).toBe(0)
  })

  it('never loses a failed word when the queue is shorter than the gap', () => {
    let s = startSession(['a', 'b'])
    s = advance(s, 'again')
    expect(s.queue).toEqual(['b', 'a'])
  })

  it('repeats the last card immediately if it is failed', () => {
    let s = startSession(['a'])
    s = advance(s, 'again')
    expect(s.queue).toEqual(['a'])
    expect(isFinished(s)).toBe(false)
  })

  it('tracks gradings and accuracy across repeats', () => {
    let s = startSession(['a', 'b'])
    s = advance(s, 'again') // a failed
    s = advance(s, 'good') // b recalled
    s = advance(s, 'good') // a on its second attempt
    expect(s.reviewed).toBe(3)
    expect(s.correct).toBe(2)
    expect(isFinished(s)).toBe(true)
  })

  it('only ends once every word has been recalled at least once', () => {
    let s = startSession(['a', 'b', 'c'])
    for (let i = 0; i < 3; i++) s = advance(s, 'again')
    expect(isFinished(s)).toBe(false)
    expect(new Set(s.queue)).toEqual(new Set(['a', 'b', 'c']))
  })

  it('keeps words unique in the queue', () => {
    let s = startSession(TEN)
    for (let i = 0; i < 25; i++) {
      s = advance(s, i % 3 === 0 ? 'again' : 'good')
      expect(new Set(s.queue).size).toBe(s.queue.length)
      if (isFinished(s)) break
    }
    expect(isFinished(s)).toBe(true)
  })

  it('does not mutate the state it is given', () => {
    const s = startSession(TEN)
    const snapshot = { ...s, queue: [...s.queue] }
    advance(s, 'again')
    expect(s).toEqual(snapshot)
  })

  it('is a no-op on a finished session', () => {
    const s = startSession([])
    expect(advance(s, 'good')).toEqual(s)
  })

  it('reinserts at the documented gap', () => {
    const s = advance(startSession(TEN), 'again')
    expect(s.queue.indexOf('a')).toBe(LAPSE_REINSERT_GAP)
  })
})

describe('formatInterval', () => {
  it('uses days, weeks, months, then years', () => {
    expect(formatInterval(1)).toBe('1d')
    expect(formatInterval(6)).toBe('6d')
    expect(formatInterval(7)).toBe('1w')
    expect(formatInterval(21)).toBe('3w')
    expect(formatInterval(30)).toBe('1mo')
    expect(formatInterval(180)).toBe('6mo')
    expect(formatInterval(365)).toBe('1.0y')
  })
})
