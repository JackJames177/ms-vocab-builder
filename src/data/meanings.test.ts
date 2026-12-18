import { describe, expect, it } from 'vitest'
import { cardMeanings, labelsPartsOfSpeech } from './meanings'
import { WORDS, WORDS_BY_ID } from './words'

const word = (id: string) => {
  const w = WORDS_BY_ID.get(id)
  if (!w) throw new Error(`${id} is not in the deck`)
  return w
}

describe('card meanings', () => {
  it('lists the primary meaning first, then each sense in order', () => {
    const pitch = word('pitch')
    const meanings = cardMeanings(pitch)
    expect(meanings.map((m) => m.definition)).toEqual([pitch.definition, ...pitch.senses!.map((s) => s.definition)])
  })

  it("gives a sense without its own part of speech the word's", () => {
    expect(cardMeanings(word('pitch')).map((m) => m.pos)).toEqual(['noun', 'noun', 'noun', 'noun'])
  })

  it('carries a sense that is a different part of speech', () => {
    expect(cardMeanings(word('principal')).map((m) => m.pos)).toEqual(['noun', 'adjective'])
    expect(cardMeanings(word('contrast')).map((m) => m.pos)).toEqual(['verb', 'noun'])
  })

  it('labels meanings only when the parts of speech differ', () => {
    expect(labelsPartsOfSpeech(cardMeanings(word('principal')))).toBe(true)
    expect(labelsPartsOfSpeech(cardMeanings(word('pitch')))).toBe(false)
    expect(labelsPartsOfSpeech(cardMeanings(word('abundant')))).toBe(false)
  })

  it('labels a card whose second sense switches part of speech mid-list', () => {
    // conduct: verb, then a noun sense, then another verb sense.
    const conduct = cardMeanings(word('conduct'))
    expect(conduct.map((m) => m.pos)).toEqual(['verb', 'noun', 'verb'])
    expect(labelsPartsOfSpeech(conduct)).toBe(true)
  })

  it('finds every mixed card in the deck, so the count is visible', () => {
    const mixed = WORDS.filter((w) => labelsPartsOfSpeech(cardMeanings(w))).map((w) => w.word)
    // 20-odd words in this deck have a second meaning that changes the part of
    // speech. Zero would mean the labels never show; all 47 would mean every
    // multi-meaning card got labels, which is the bug this guards against.
    expect(mixed.length).toBeGreaterThan(10)
    expect(mixed.length).toBeLessThan(WORDS.filter((w) => w.senses?.length).length)
  })
})
