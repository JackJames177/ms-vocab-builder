import { describe, expect, it } from 'vitest'
import { countSyllables, fleschKincaidGrade } from './readability'
import { bannedTermsIn } from './bannedTopics'

describe('countSyllables', () => {
  it.each([
    ['cat', 1],
    ['the', 1],
    ['dog', 1],
    ['happen', 2],
    ['compare', 2],
    ['airplanes', 2],
    ['people', 2],
    ['analyze', 3],
    ['evidence', 3],
    ['obvious', 3],
    ['different', 3],
    ['significant', 4],
    ['understanding', 4],
  ])('%s has %i', (word, n) => {
    expect(countSyllables(word)).toBe(n)
  })

  it('never returns zero for a real word', () => {
    expect(countSyllables('rhythm')).toBeGreaterThan(0)
  })
})

describe('fleschKincaidGrade', () => {
  it('scores very simple text below grade 1', () => {
    expect(fleschKincaidGrade('The cat sat on the mat.')).toBeLessThan(1)
  })

  it('scores long, polysyllabic text far above middle school', () => {
    const hard =
      'Notwithstanding considerable institutional reluctance, the administration ' +
      'ultimately authorized comprehensive organizational restructuring initiatives.'
    expect(fleschKincaidGrade(hard)).toBeGreaterThan(14)
  })

  it('counts a phrase with no period as one sentence', () => {
    // 0.39 × 4 words + 11.8 × (4 syllables / 4 words) − 15.59
    expect(fleschKincaidGrade('we go to see')).toBeCloseTo(0.39 * 4 + 11.8 - 15.59, 5)
  })

  it('can leave the headword out of the score', () => {
    const s = 'Practicing made a significant difference.'
    const withWord = fleschKincaidGrade(s)
    const without = fleschKincaidGrade(s, (t) => t.toLowerCase().startsWith('significa'))
    expect(without).toBeLessThan(withWord)
  })
})

describe('bannedTermsIn', () => {
  it('names the term and its topic', () => {
    expect(bannedTermsIn('He bought a Nike shirt.')).toEqual(['nike (brands)'])
  })

  it('matches whole words only', () => {
    // "warm" contains "war"; "skill" contains "kill".
    expect(bannedTermsIn('A warm day of skill practice.')).toEqual([])
  })

  it('leaves kid-world words that only look risky alone', () => {
    expect(bannedTermsIn('She took a shot, then ran to the office for the class election.')).toEqual(
      [],
    )
  })
})
