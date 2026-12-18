import { describe, expect, it } from 'vitest'
import { DECK_COMPLETE, INTRODUCTION_IDS, TIER_SIZES, WORDS, WORDS_BY_ID, WORD_IDS } from './words'
import { TIERS, type PartOfSpeech, type Sense, type Tier, type Word } from './word'
import { findBlank } from './blank'
import { fleschKincaidGrade } from './readability'
import { bannedTermsIn } from './bannedTopics'
import { DEFAULT_SETTINGS } from '../srs/store'
import headwordList from './headwords.json'

/** The parent-approved list (content/headwords.md is generated from it). */
interface Headword {
  word: string
  pos: PartOfSpeech
  tier: Tier
  batch: number
  group: string
  /** Root family key, for words taught through their root. */
  root?: string
  /** Precision set name, for words taught as a set of near neighbours. */
  set?: string
  secondMeaning?: string
}
const HEADWORDS = headwordList as Headword[]
const HEADWORDS_BY_WORD = new Map(HEADWORDS.map((h) => [h.word, h]))

const PARTS_OF_SPEECH: PartOfSpeech[] = ['noun', 'verb', 'adjective', 'adverb']

/**
 * Every check below runs over the whole deck and reports *which* words failed.
 * A bare `expect(false).toBe(true)` on 300 records tells you nothing useful, so
 * each test collects offenders and asserts the list is empty.
 */
function offenders(predicate: (w: Word) => string | null): string[] {
  return WORDS.map((w) => {
    const problem = predicate(w)
    return problem === null ? null : `${w.word}: ${problem}`
  }).filter((x): x is string => x !== null)
}

/**
 * Crude stemmer, used only to confirm the example sentence actually uses the
 * word. It over-matches rather than under-matches: a false pass is a missed
 * nit, a false failure would block a correct record.
 */
function stemOf(word: string): string {
  const base = word.toLowerCase().replace(/[ey]$/, '')
  return base.slice(0, Math.max(4, base.length - 2))
}

function usesWord(sentence: string, word: string): boolean {
  const stem = stemOf(word)
  return sentence
    .toLowerCase()
    .split(/[^a-z]+/)
    .some((token) => token.startsWith(stem))
}

/** Audience limits for an 11–14-year-old reader (see CLAUDE.md). */
const MAX_DEFINITION_WORDS = 12
const MIN_EXAMPLE_CHARS = 40
const MAX_EXAMPLE_CHARS = 140
/**
 * Readability ceilings, scored on each card as the student reads it — the
 * definition followed by its example — rather than on each line alone.
 * Flesch-Kincaid is a passage measure: on a six-word phrase, two everyday
 * three-syllable words ("important", "difference") decide the score, and a
 * per-line cap of 7 failed a third of plainly simple definitions. Scored as a
 * passage, simple cards land around grade 3–7 and a deliberately adult card
 * scores above 20, so the gate still catches the real problem.
 */
const MAX_CARD_GRADE = 8
const MAX_DECK_MEAN_GRADE = 6

function countWords(phrase: string): number {
  return phrase.trim().split(/\s+/).length
}

/**
 * Every passage the student reads for a word, for readability and topic
 * checks: each meaning's card, plus the second example read with the primary
 * definition.
 */
function passagesOf(w: Word): { definition: string; example: string; label: string }[] {
  return [...meaningsOf(w), { definition: w.definition, example: w.example2, label: 'second example' }]
}

/** Every (definition, example) pair on a word: the primary one plus any senses. */
function meaningsOf(w: Word): { definition: string; example: string; label: string }[] {
  return [
    { definition: w.definition, example: w.example, label: 'primary' },
    ...(w.senses ?? []).map((s, i) => ({ ...s, label: `sense ${i + 2}` })),
  ]
}

/** Flesch-Kincaid grade of one card, leaving the headword itself out of the score. */
function cardGrade(word: string, definition: string, example: string): number {
  const stem = stemOf(word)
  return fleschKincaidGrade(`${definition}. ${example}`, (t) => t.toLowerCase().startsWith(stem))
}

describe('deck integrity', () => {
  it('has words', () => {
    expect(WORDS.length).toBeGreaterThan(0)
  })

  it('has no duplicate entries', () => {
    const seen = new Set<string>()
    const dupes: string[] = []
    for (const w of WORDS) {
      if (seen.has(w.id)) dupes.push(w.id)
      seen.add(w.id)
    }
    expect(dupes).toEqual([])
  })

  it('uses the word itself as the id', () => {
    expect(offenders((w) => (w.id === w.word ? null : `id "${w.id}" ≠ word`))).toEqual([])
  })

  it('stores plain lowercase headwords', () => {
    expect(offenders((w) => (/^[a-z]+$/.test(w.word) ? null : 'not plain lowercase'))).toEqual(
      [],
    )
  })

  it('is sorted by tier so core words come first', () => {
    const tiers = WORDS.map((w) => w.tier)
    expect(tiers).toEqual([...tiers].sort((a, b) => a - b))
  })

  it('exposes ids matching the deck', () => {
    expect(WORD_IDS).toHaveLength(WORDS.length)
    expect(WORDS_BY_ID.size).toBe(WORDS.length)
  })
})

describe('definitions', () => {
  it('are non-empty phrases', () => {
    expect(offenders((w) => (w.definition.trim().length >= 8 ? null : 'too short'))).toEqual([])
  })

  it('start lowercase and carry no trailing period', () => {
    expect(
      offenders((w) => {
        if (/^[A-Z]/.test(w.definition)) return 'starts with a capital'
        if (/\.$/.test(w.definition)) return 'ends with a period'
        return null
      }),
    ).toEqual([])
  })

  it('never define a word using itself', () => {
    // "infer: to make an inference" teaches nothing.
    expect(
      offenders((w) =>
        w.definition.toLowerCase().includes(stemOf(w.word)) ? 'circular definition' : null,
      ),
    ).toEqual([])
  })

  it(`use ${MAX_DEFINITION_WORDS} words or fewer, including additional senses`, () => {
    // Short and plain: a definition longer than this is usually explaining
    // around a harder word that should have been replaced.
    expect(
      offenders((w) => {
        const long = meaningsOf(w).filter((m) => countWords(m.definition) > MAX_DEFINITION_WORDS)
        return long.length
          ? long.map((m) => `${m.label} has ${countWords(m.definition)} words`).join('; ')
          : null
      }),
    ).toEqual([])
  })

  it('are unique across the deck', () => {
    // Two words sharing a definition makes one of them unanswerable as a quiz
    // question, since both options would be correct.
    const byDefinition = new Map<string, string[]>()
    for (const w of WORDS) {
      const key = w.definition.toLowerCase()
      byDefinition.set(key, [...(byDefinition.get(key) ?? []), w.word])
    }
    const collisions = [...byDefinition.values()].filter((ws) => ws.length > 1)
    expect(collisions).toEqual([])
  })
})

describe('example sentences', () => {
  it('actually use the word', () => {
    expect(offenders((w) => (usesWord(w.example, w.word) ? null : 'word not present'))).toEqual(
      [],
    )
  })

  it(`are ${MIN_EXAMPLE_CHARS}–${MAX_EXAMPLE_CHARS} characters: room for a context clue, short enough to read at a glance`, () => {
    // A sentence too short to imply the meaning defeats the purpose of having
    // one; a long one loses a 12-year-old before the clue arrives.
    expect(
      offenders((w) => {
        if (w.example.length < MIN_EXAMPLE_CHARS) return `too short (${w.example.length})`
        if (w.example.length > MAX_EXAMPLE_CHARS) return `too long (${w.example.length})`
        return null
      }),
    ).toEqual([])
  })

  it('are properly formed sentences', () => {
    expect(
      offenders((w) => {
        if (!/^[A-Z"']/.test(w.example)) return 'does not start with a capital'
        if (!/[.!?]$/.test(w.example)) return 'no terminal punctuation'
        return null
      }),
    ).toEqual([])
  })

  it('do not simply restate the definition', () => {
    expect(
      offenders((w) =>
        w.example.toLowerCase().includes(w.definition.toLowerCase())
          ? 'example contains the definition verbatim'
          : null,
      ),
    ).toEqual([])
  })
})

describe('second example (fill-in-the-blank)', () => {
  it('uses exactly one form of the word, so the blank is unambiguous', () => {
    expect(
      offenders((w) => (findBlank(w.example2, w.word) ? null : 'no single form of the word to blank out')),
    ).toEqual([])
  })

  it(`is a properly formed sentence of ${MIN_EXAMPLE_CHARS}–${MAX_EXAMPLE_CHARS} characters`, () => {
    expect(
      offenders((w) => {
        const e = w.example2
        if (e.length < MIN_EXAMPLE_CHARS) return `too short (${e.length})`
        if (e.length > MAX_EXAMPLE_CHARS) return `too long (${e.length})`
        if (!/^[A-Z"']/.test(e)) return 'does not start with a capital'
        if (!/[.!?]$/.test(e)) return 'no terminal punctuation'
        return null
      }),
    ).toEqual([])
  })

  it('is a different sentence from the card example and does not restate the definition', () => {
    expect(
      offenders((w) => {
        if (w.example2 === w.example) return 'same as the card example'
        if (w.example2.toLowerCase().includes(w.definition.toLowerCase())) return 'contains the definition'
        return null
      }),
    ).toEqual([])
  })
})

describe('additional senses', () => {
  // Flatten every (word, sense) pair so failures name the exact word and sense.
  function senseOffenders(check: (w: Word, s: Sense, i: number) => string | null): string[] {
    const out: string[] = []
    for (const w of WORDS) {
      w.senses?.forEach((s, i) => {
        const problem = check(w, s, i)
        if (problem !== null) out.push(`${w.word} sense ${i + 2}: ${problem}`)
      })
    }
    return out
  }

  it('give one to three additional senses when present', () => {
    expect(
      offenders((w) =>
        w.senses === undefined || (w.senses.length >= 1 && w.senses.length <= 3)
          ? null
          : `${w.senses.length} extra senses`,
      ),
    ).toEqual([])
  })

  it('have definitions in the same phrase form as the primary', () => {
    expect(
      senseOffenders((_w, s) => {
        if (s.definition.trim().length < 8) return 'definition too short'
        if (/^[A-Z]/.test(s.definition)) return 'definition starts with a capital'
        if (/\.$/.test(s.definition)) return 'definition ends with a period'
        return null
      }),
    ).toEqual([])
  })

  it('do not repeat the primary meaning or each other', () => {
    // A "second sense" identical to the first teaches nothing.
    expect(
      offenders((w) => {
        if (w.senses === undefined) return null
        const defs = [w.definition, ...w.senses.map((s) => s.definition)].map((d) => d.toLowerCase())
        return new Set(defs).size === defs.length ? null : 'duplicate meaning'
      }),
    ).toEqual([])
  })

  it('have example sentences that use the word', () => {
    expect(senseOffenders((w, s) => (usesWord(s.example, w.word) ? null : 'word not in example'))).toEqual(
      [],
    )
  })

  it('have properly formed example sentences within the length bounds', () => {
    expect(
      senseOffenders((_w, s) => {
        if (s.example.length < MIN_EXAMPLE_CHARS) return `example too short (${s.example.length})`
        if (s.example.length > MAX_EXAMPLE_CHARS) return `example too long (${s.example.length})`
        if (!/^[A-Z"']/.test(s.example)) return 'example not capitalized'
        if (!/[.!?]$/.test(s.example)) return 'example has no terminal punctuation'
        return null
      }),
    ).toEqual([])
  })

  it('use a known part of speech when one is specified', () => {
    expect(
      senseOffenders((_w, s) =>
        s.pos === undefined || PARTS_OF_SPEECH.includes(s.pos) ? null : `bad pos "${s.pos}"`,
      ),
    ).toEqual([])
  })
})

describe('written for an 11–14-year-old', () => {
  it(`reads at grade ${MAX_CARD_GRADE} or below on every card (Flesch-Kincaid)`, () => {
    expect(
      offenders((w) => {
        const hard = passagesOf(w)
          .map((m) => ({ ...m, grade: cardGrade(w.word, m.definition, m.example) }))
          .filter((m) => m.grade > MAX_CARD_GRADE)
        return hard.length
          ? hard.map((m) => `${m.label} reads at grade ${m.grade.toFixed(1)}`).join('; ')
          : null
      }),
    ).toEqual([])
  })

  it(`averages grade ${MAX_DECK_MEAN_GRADE} or below across the whole deck`, () => {
    // The per-card ceiling allows for noise on short text; the average is
    // where a 6th grader's actual reading load shows.
    const grades = WORDS.flatMap((w) =>
      passagesOf(w).map((m) => cardGrade(w.word, m.definition, m.example)),
    )
    const mean = grades.reduce((a, b) => a + b, 0) / grades.length
    expect(mean).toBeLessThanOrEqual(MAX_DECK_MEAN_GRADE)
  })

  it('stay away from banned topics (violence, romance, substances, adult world, politics, brands)', () => {
    expect(
      offenders((w) => {
        const hits = passagesOf(w).flatMap((m) =>
          bannedTermsIn(`${m.definition} ${m.example}`).map((t) => `${m.label}: ${t}`),
        )
        return hits.length ? hits.join('; ') : null
      }),
    ).toEqual([])
  })
})

describe('antonyms', () => {
  it('give one to three opposites when present', () => {
    expect(
      offenders((w) =>
        w.antonyms === undefined || (w.antonyms.length >= 1 && w.antonyms.length <= 3)
          ? null
          : `${w.antonyms.length} antonyms`,
      ),
    ).toEqual([])
  })

  it('are lowercase, unique, and neither the word nor one of its synonyms', () => {
    expect(
      offenders((w) => {
        const a = w.antonyms ?? []
        if (a.some((x) => x !== x.toLowerCase())) return 'not lowercase'
        if (new Set(a).size !== a.length) return 'duplicates'
        if (a.includes(w.word)) return 'lists itself'
        const both = a.filter((x) => w.synonyms.includes(x))
        return both.length ? `also a synonym: ${both.join(', ')}` : null
      }),
    ).toEqual([])
  })
})

describe('synonyms', () => {
  it('give two to four alternatives', () => {
    expect(
      offenders((w) =>
        w.synonyms.length >= 2 && w.synonyms.length <= 4
          ? null
          : `${w.synonyms.length} synonyms`,
      ),
    ).toEqual([])
  })

  it('are lowercase, unique, and exclude the word itself', () => {
    expect(
      offenders((w) => {
        if (w.synonyms.some((s) => s !== s.toLowerCase())) return 'not lowercase'
        if (new Set(w.synonyms).size !== w.synonyms.length) return 'duplicates'
        if (w.synonyms.includes(w.word)) return 'lists itself'
        return null
      }),
    ).toEqual([])
  })
})

describe('confusable words (quiz distractors)', () => {
  it('give exactly three, all distinct and none self-referential', () => {
    expect(
      offenders((w) => {
        if (w.confusableWith.length !== 3) return `${w.confusableWith.length} confusables`
        if (new Set(w.confusableWith).size !== 3) return 'duplicates'
        if (w.confusableWith.includes(w.id)) return 'references itself'
        return null
      }),
    ).toEqual([])
  })

  it('all reference words on the approved list', () => {
    // Batches are written in turn, so a confusable may not be written yet; it
    // must at least be a word the deck will have.
    expect(
      offenders((w) => {
        const unknown = w.confusableWith.filter((id) => !HEADWORDS_BY_WORD.has(id))
        return unknown.length ? `not on the approved list: ${unknown.join(', ')}` : null
      }),
    ).toEqual([])
  })

  it.skipIf(!DECK_COMPLETE)('all reference words that exist in the deck', () => {
    // Quiz mode reads these words' definitions to build wrong answers, so a
    // dangling id would render an empty option.
    expect(
      offenders((w) => {
        const missing = w.confusableWith.filter((id) => !WORDS_BY_ID.has(id))
        return missing.length ? `unknown ids ${missing.join(', ')}` : null
      }),
    ).toEqual([])
  })

  it('share the part of speech of the word they distract from', () => {
    // A noun definition offered against a verb is eliminable on grammar alone,
    // which lets the student answer without knowing the word.
    expect(
      offenders((w) => {
        const mismatched = w.confusableWith
          .map((id) => HEADWORDS_BY_WORD.get(id))
          .filter((c): c is Headword => c !== undefined && c.pos !== w.pos)
          .map((c) => `${c.word} (${c.pos})`)
        return mismatched.length ? `pos mismatch: ${mismatched.join(', ')}` : null
      }),
    ).toEqual([])
  })

  it('are never synonyms of the word', () => {
    // The core distractor rule. If `infer` listed `deduce` as confusable, the
    // quiz would present two correct answers.
    expect(
      offenders((w) => {
        const bad = w.confusableWith.filter((id) => {
          const other = WORDS_BY_ID.get(id)
          if (!other) return false
          return (
            w.synonyms.includes(other.word) ||
            other.synonyms.includes(w.word) ||
            // Sharing a synonym is strong evidence two words mean the same thing.
            other.synonyms.some((s) => w.synonyms.includes(s))
          )
        })
        return bad.length ? `synonymous distractors: ${bad.join(', ')}` : null
      }),
    ).toEqual([])
  })

  it("never come from the word's own precision set", () => {
    // Set members are taught side by side on the card ("which fits best");
    // using one as a wrong answer would mark a near-right choice as wrong.
    expect(
      offenders((w) => {
        const set = HEADWORDS_BY_WORD.get(w.word)?.set
        if (!set) return null
        const inSet = w.confusableWith.filter((id) => HEADWORDS_BY_WORD.get(id)?.set === set)
        return inSet.length ? `same precision set: ${inSet.join(', ')}` : null
      }),
    ).toEqual([])
  })

  it('carry definitions different from the word they distract from', () => {
    expect(
      offenders((w) => {
        const same = w.confusableWith.filter(
          (id) => WORDS_BY_ID.get(id)?.definition.toLowerCase() === w.definition.toLowerCase(),
        )
        return same.length ? `identical definition: ${same.join(', ')}` : null
      }),
    ).toEqual([])
  })
})

describe('metadata', () => {
  it('uses a known part of speech', () => {
    expect(
      offenders((w) => (PARTS_OF_SPEECH.includes(w.pos) ? null : `bad pos "${w.pos}"`)),
    ).toEqual([])
  })

  it('assigns every word a tier of 1, 2, or 3', () => {
    expect(offenders((w) => (TIERS.includes(w.tier) ? null : `tier ${w.tier}`))).toEqual([])
  })

  it.skipIf(!DECK_COMPLETE)('has the planned number of words in each tier', () => {
    const counts = Object.fromEntries(TIERS.map((t) => [t, WORDS.filter((w) => w.tier === t).length]))
    expect(counts).toEqual(TIER_SIZES)
  })
})

describe('approved headword list', () => {
  it('has the planned number of unique words in each tier', () => {
    expect(HEADWORDS_BY_WORD.size).toBe(HEADWORDS.length)
    const counts = Object.fromEntries(TIERS.map((t) => [t, HEADWORDS.filter((h) => h.tier === t).length]))
    expect(counts).toEqual(TIER_SIZES)
  })

  it("splits into eight alphabetical batches of 50: the parent's list, then school words", () => {
    const parents = HEADWORDS.filter((h) => h.tier < 3).map((h) => h.word).sort()
    const school = HEADWORDS.filter((h) => h.tier === 3).map((h) => h.word).sort()
    const expected = new Map([
      ...parents.map((w, i) => [w, 1 + Math.floor(i / 50)] as const),
      ...school.map((w, i) => [w, 5 + Math.floor(i / 50)] as const),
    ])
    expect(HEADWORDS.filter((h) => h.batch !== expected.get(h.word)).map((h) => h.word)).toEqual([])
  })

  it('contains every deck word, with the same tier, part of speech, root family, and set', () => {
    // Keeps the written deck from drifting off the list the parent approved.
    expect(
      offenders((w) => {
        const h = HEADWORDS_BY_WORD.get(w.word)
        if (!h) return 'not on the approved list'
        if (h.tier !== w.tier) return `approved for tier ${h.tier}, written as tier ${w.tier}`
        if (h.pos !== w.pos) return `approved as ${h.pos}, written as ${w.pos}`
        if (h.root !== w.root?.key) return `root family "${w.root?.key}", approved as "${h.root}"`
        if (h.set !== w.precisionSet?.name) return `set "${w.precisionSet?.name}", approved as "${h.set}"`
        if (h.secondMeaning && !w.senses?.length) return `planned second meaning missing (${h.secondMeaning})`
        return null
      }),
    ).toEqual([])
  })

  it.skipIf(!DECK_COMPLETE)('is fully written: every approved word is in the deck', () => {
    expect(HEADWORDS.filter((h) => !WORDS_BY_ID.has(h.word)).map((h) => h.word)).toEqual([])
  })

})

describe('root families', () => {
  const rooted = WORDS.filter((w) => w.root)
  // Other spellings a root takes inside real words. "speculate" belongs to the
  // spect (look) family, but its root is spelled "spec" (as in spectacles).
  // Faking "spect" into its word parts would teach the wrong spelling.
  const ROOT_SPELLINGS: Record<string, string[]> = { spect: ['spec'] }

  it('name the root inside the word parts, in "part (meaning) + part (meaning)" form', () => {
    expect(
      offenders((w) => {
        if (!w.root) return null
        const { key, meaning, parts } = w.root
        if (!meaning.trim() || meaning !== meaning.toLowerCase()) return 'meaning missing or not lowercase'
        if (!/^[a-z-]+ \([^)]+\)( \+ [a-z-]+ \([^)]+\))*$/.test(parts)) return `parts "${parts}" not in form`
        const alts = [...key.split('/').map((k) => k.replace(/-/g, '')), ...(ROOT_SPELLINGS[key] ?? [])]
        return alts.some((k) => parts.includes(k)) ? null : `parts "${parts}" never shows the root "${key}"`
      }),
    ).toEqual([])
  })

  it('give every member of a family the same root meaning', () => {
    const meanings = new Map<string, Set<string>>()
    for (const w of rooted) {
      meanings.set(w.root!.key, (meanings.get(w.root!.key) ?? new Set()).add(w.root!.meaning))
    }
    expect([...meanings].filter(([, m]) => m.size > 1).map(([k, m]) => `${k}: ${[...m].join(' / ')}`)).toEqual([])
  })
})

describe('precision sets', () => {
  it('give each member a short nuance in phrase form', () => {
    expect(
      offenders((w) => {
        const n = w.precisionSet?.nuance
        if (n === undefined) return null
        if (countWords(n) > 10) return `nuance has ${countWords(n)} words`
        if (/^[A-Z]/.test(n) || /\.$/.test(n)) return 'nuance not in phrase form'
        return null
      }),
    ).toEqual([])
  })

  it('give each member of a set a different nuance', () => {
    const bySet = new Map<string, string[]>()
    for (const w of WORDS) {
      if (w.precisionSet) bySet.set(w.precisionSet.name, [...(bySet.get(w.precisionSet.name) ?? []), w.precisionSet.nuance])
    }
    expect([...bySet].filter(([, ns]) => new Set(ns).size !== ns.length).map(([k]) => k)).toEqual([])
  })
})

describe('introduction order', () => {
  it('contains exactly the same words as the deck', () => {
    expect([...INTRODUCTION_IDS].sort()).toEqual([...WORD_IDS].sort())
  })

  it('introduces every core word before any stretch word, and stretch before school', () => {
    // The shuffle is *within* a tier — the words needed first come first.
    const tierSeq = INTRODUCTION_IDS.map((id) => WORDS_BY_ID.get(id)!.tier)
    expect(tierSeq).toEqual([...tierSeq].sort((a, b) => a - b))
  })

  it('does not even lean alphabetical within any tier', () => {
    // The batches are written A–Z; the student must never meet them that way.
    // A list that is only "not perfectly sorted" could still run mostly A–Z,
    // so measure the lean: the rank correlation between introduction order and
    // A–Z order (1 = alphabetical, 0 = unrelated, -1 = Z–A). The shuffle
    // measures about 0.1 or less on this deck; 0.3 would be a visible drift.
    for (const tier of TIERS) {
      const ids = INTRODUCTION_IDS.filter((id) => WORDS_BY_ID.get(id)!.tier === tier)
      const n = ids.length
      if (n < 5) continue
      const alphaRank = new Map([...ids].sort().map((id, i) => [id, i]))
      const d2 = ids.reduce((sum, id, i) => sum + (i - alphaRank.get(id)!) ** 2, 0)
      const rho = 1 - (6 * d2) / (n * (n * n - 1))
      expect(Math.abs(rho), `tier ${tier} rank correlation with A–Z`).toBeLessThan(0.3)
    }
  })

  it('is deterministic — same order every time it is derived', () => {
    expect(INTRODUCTION_IDS).toEqual([...INTRODUCTION_IDS])
  })

  it.skipIf(!DECK_COMPLETE)(
    "keeps most confusable pairs out of the same day's new words",
    () => {
      // Measured against this deck's own confusables, all of them rather than
      // one hand-picked cluster. With a within-tier shuffle about 1 in 10
      // same-tier pairs lands within one day's new-word allowance of each
      // other by chance; alphabetical order would put most of them there,
      // since look-alikes sort together. The bar sits between the two.
      const pos = new Map(INTRODUCTION_IDS.map((id, i) => [id, i]))
      let pairs = 0
      let close = 0
      for (const w of WORDS) {
        for (const c of w.confusableWith) {
          pairs += 1
          if (Math.abs(pos.get(w.id)! - pos.get(c)!) < DEFAULT_SETTINGS.newPerDay) close += 1
        }
      }
      expect(close / pairs).toBeLessThan(0.2)
    },
  )
})
