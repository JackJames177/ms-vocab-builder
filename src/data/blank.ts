/**
 * Locating a word inside a sentence, for the fill-in-the-blank mode.
 *
 * The blank must cover the exact form the sentence uses ("conceded", not
 * "concede"), so this generates the ordinary English inflections of a
 * headword and finds the one token that matches. The validator requires every
 * `example2` to contain exactly one such token, so the mode never has to guess
 * which word to hide. Grading a typed answer lives in fill.ts.
 */

const VOWEL = /[aeiou]/

/** Plausible inflected forms of a headword: plurals, tenses, -ly, -er, and so on. */
export function formsOf(word: string): Set<string> {
  const w = word.toLowerCase()
  const out = new Set<string>([w])
  const add = (...xs: string[]) => xs.forEach((x) => out.add(x))
  add(`${w}s`, `${w}es`, `${w}ed`, `${w}d`, `${w}ing`, `${w}ly`, `${w}er`, `${w}est`, `${w}ness`)
  if (w.endsWith('e')) {
    const b = w.slice(0, -1)
    add(`${b}ing`, `${b}ed`, `${b}er`, `${b}est`, `${b}y`)
  }
  if (/[^aeiou]y$/.test(w)) {
    const b = w.slice(0, -1)
    add(`${b}ies`, `${b}ied`, `${b}ier`, `${b}iest`, `${b}ily`, `${b}iness`)
  }
  // Doubled final consonant after a single vowel: omit → omitted, emit → emitting.
  const last = w.at(-1) ?? ''
  if (/[bdgklmnprt]/.test(last) && VOWEL.test(w.at(-2) ?? '') && !VOWEL.test(w.at(-3) ?? '')) {
    add(`${w}${last}ed`, `${w}${last}ing`, `${w}${last}er`)
  }
  if (w.endsWith('le')) add(`${w.slice(0, -1)}y`) // durable → durably
  if (w.endsWith('ic')) add(`${w}ally`) // chronic → chronically
  return out
}

export interface Blank {
  before: string
  /** The form of the word the sentence uses, exactly as written. */
  answer: string
  after: string
}

/** The sentence split around the one form of `word` it uses, or null if it uses none or several. */
export function findBlank(sentence: string, word: string): Blank | null {
  const forms = formsOf(word)
  const matches = [...sentence.matchAll(/[A-Za-z]+/g)].filter((m) => forms.has(m[0].toLowerCase()))
  if (matches.length !== 1) return null
  const m = matches[0]
  const i = m.index ?? 0
  return { before: sentence.slice(0, i), answer: m[0], after: sentence.slice(i + m[0].length) }
}
