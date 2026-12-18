import { describe, expect, it } from 'vitest'
import { findBlank } from './blank'
import { checkFill, deckFormIndex, editDistance, normalizeAnswer, slipsAllowed } from './fill'
import { WORDS, WORDS_BY_ID } from './words'

const DECK = deckFormIndex(WORDS.map((w) => w.word))

/** Grade `typed` against a real deck word's fill-in sentence. */
function grade(id: string, typed: string) {
  const word = WORDS_BY_ID.get(id)!
  const blank = findBlank(word.example2, word.word)!
  return checkFill(typed, word, blank, DECK)
}

describe('normalizing a typed answer', () => {
  it('ignores case, edge spaces, and edge punctuation', () => {
    expect(normalizeAnswer('  Erupted. ')).toBe('erupted')
    expect(normalizeAnswer('"emit"')).toBe('emit')
  })
})

describe('edit distance', () => {
  it('counts an adjacent swap as one slip', () => {
    expect(editDistance('recieve', 'receive')).toBe(1)
  })
  it('counts a missing, extra, or changed letter as one slip', () => {
    expect(editDistance('concede', 'consede')).toBe(1)
    expect(editDistance('concede', 'concde')).toBe(1)
    expect(editDistance('concede', 'conceede')).toBe(1)
  })
  it('forgives nothing under 5 letters, one slip to 8, two from 9', () => {
    expect([slipsAllowed(4), slipsAllowed(5), slipsAllowed(8), slipsAllowed(9)]).toEqual([0, 1, 1, 2])
  })
})

describe('grading a fill-in answer', () => {
  it('accepts the exact form in the sentence, any case', () => {
    expect(grade('erupt', 'erupted')).toEqual({ outcome: 'correct', expected: 'erupted' })
    expect(grade('erupt', 'ERUPTED')?.outcome).toBe('correct')
  })

  it('accepts the plain word or another form of it', () => {
    expect(grade('erupt', 'erupt')?.outcome).toBe('correct')
    expect(grade('erupt', 'erupts')?.outcome).toBe('correct')
  })

  it('counts a small spelling slip as correct, but says so', () => {
    expect(grade('concede', 'consceded')?.outcome).toBe('close')
    expect(grade('unprecedented', 'unpresidented')?.outcome).toBe('close')
  })

  it('marks a slip that lands on another deck word wrong', () => {
    // emit / omit is exactly the mix-up the deck teaches.
    expect(grade('emit', 'omit')).toEqual({ outcome: 'wrong', expected: 'emit', otherWord: 'omit' })
    expect(grade('precede', 'proceeds')).toMatchObject({ outcome: 'wrong', otherWord: 'proceed' })
  })

  it('counts any form of a listed synonym as a retry, irregular ones and phrases too', () => {
    // pursue lists "chase"; the sentence wants a past tense.
    expect(grade('pursue', 'chased')?.outcome).toBe('synonym')
    // conduct lists "lead"; "led" is irregular.
    expect(grade('conduct', 'led')?.outcome).toBe('synonym')
    // postpone lists "put off".
    expect(grade('postpone', 'putting off')?.outcome).toBe('synonym')
  })

  it('treats a listed synonym as a retry, not a miss, even when it is a deck word', () => {
    expect(grade('abundant', 'plentiful')?.outcome).toBe('synonym')
    expect(grade('verify', 'confirm')?.outcome).toBe('synonym')
  })

  it('marks an unrelated word wrong and reports the expected form', () => {
    expect(grade('smug', 'happy')).toEqual({ outcome: 'wrong', expected: 'smug' })
  })

  it('does not forgive a slip on a short word', () => {
    expect(grade('smug', 'smog')?.outcome).toBe('wrong')
  })

  it('returns nothing for an empty answer', () => {
    expect(grade('emit', '   ')).toBeNull()
  })

  it('can grade every word in the deck: each sentence has its blank, and its own answer passes', () => {
    const failures = WORDS.filter((w) => {
      const blank = findBlank(w.example2, w.word)
      return blank === null || checkFill(blank.answer, w, blank, DECK)?.outcome !== 'correct'
    }).map((w) => w.word)
    expect(failures).toEqual([])
  })
})
