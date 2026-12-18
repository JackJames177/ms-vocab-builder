import { describe, expect, it } from 'vitest'
import { FAIL_AT, REVIEW_AT, auditOverlap, contentWords, overlap } from './overlap'
import { WORDS } from './words'

describe('overlap scoring', () => {
  it('ignores filler words and matches simple word forms', () => {
    expect([...contentWords('to look at how two or more things are alike')]).toEqual([
      'look',
      'alik',
    ])
    expect(overlap('things that change', 'a thing changing')).toBe(1)
  })

  it('scores a definition contained in a longer one as full overlap', () => {
    expect(overlap('easy to see', 'easy to see or understand')).toBe(1)
  })

  it('scores unrelated definitions as zero', () => {
    expect(overlap('correct and without mistakes', 'a way of looking at something')).toBe(0)
  })
})

describe('confusable overlap audit', () => {
  const flagged = auditOverlap(WORDS)

  it('prints the review list (npm run audit)', () => {
    const lines = flagged.map(
      (p) => `  ${p.score.toFixed(2)}  ${p.word} ↔ ${p.confusable}  [${p.shared.join(', ')}]`,
    )
    console.log(
      `\nConfusable pairs sharing ≥ ${REVIEW_AT * 100}% of content words: ${flagged.length}\n` +
        (lines.join('\n') || '  (none)'),
    )
  })

  it(`never pairs a word with a near-identical distractor (≥ ${FAIL_AT * 100}% shared)`, () => {
    expect(
      flagged.filter((p) => p.score >= FAIL_AT).map((p) => `${p.word} ↔ ${p.confusable}`),
    ).toEqual([])
  })
})
