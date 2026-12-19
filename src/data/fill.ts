/**
 * Grading a typed answer in fill-in-the-blank.
 *
 * The skill being tested is the word, not its spelling or its tense, so the
 * check is forgiving in two ways and strict in one:
 *
 * - Any form of the word counts ("erupts" in a blank that holds "erupted").
 * - A small spelling slip counts, and the card shows the right spelling.
 * - But a slip that lands on another word in the deck is wrong: "omit" in the
 *   blank for "emit" is the very mix-up the deck is teaching.
 *
 * A listed synonym is neither right nor wrong. It fits the meaning, so it is
 * not a miss, but it is not the word on the card. He gets another try.
 *
 * The same goes for another word from the card's precision set ("ample" in
 * the blank for "abundant"): close in meaning, but the set exists to teach
 * the more precise choice, so he gets another try with that said. A set-mate
 * that is an opposite ("scarce" for "abundant") is still a miss.
 */
import { formsOf, type Blank } from './blank'
import type { Word } from './word'

export type FillOutcome =
  /** The word, in any form. */
  | 'correct'
  /** A small spelling slip on the word. Counts as correct. */
  | 'close'
  /** A synonym from the card: not graded; try again. */
  | 'synonym'
  /** Another word from the card's precision set, not an opposite: not graded; try again. */
  | 'neighbor'
  | 'wrong'

export interface FillResult {
  outcome: FillOutcome
  /** The form the sentence uses, as written in it. */
  expected: string
  /** When the answer is a different deck word, that word's headword ("omit"). */
  otherWord?: string
}

/** Lowercase, trimmed, inner spaces collapsed, edge punctuation and quotes dropped. */
export function normalizeAnswer(typed: string): string {
  return typed
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/^[^a-z]+|[^a-z]+$/g, '')
    .replace(/\s+/g, ' ')
}

/**
 * Edit distance with adjacent swaps counted as one edit (optimal string
 * alignment), so "recieve" is one slip from "receive", not two.
 */
export function editDistance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  )
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
      }
    }
  }
  return d[a.length][b.length]
}

/**
 * How many slips a word of this length forgives: none under 5 letters (too
 * easy to land on a different real word), one up to 8, two from 9
 * ("unprecedented", "simultaneous").
 */
export function slipsAllowed(length: number): number {
  if (length >= 9) return 2
  if (length >= 5) return 1
  return 0
}

/**
 * Every form of every headword in a deck, mapped to its headword, so a typed
 * answer can be recognised as a different deck word.
 */
export function deckFormIndex(headwords: Iterable<string>): Map<string, string> {
  const index = new Map<string, string>()
  for (const h of headwords) for (const f of formsOf(h)) if (!index.has(f)) index.set(f, h)
  return index
}

/**
 * Past forms of common irregular verbs, for matching Similar words only.
 * `formsOf` makes regular endings, so without this "led" (for Similar "lead")
 * or "gave up" (for "give up") would be marked wrong instead of earning a
 * retry. The answer itself never needs it: the sentence's own form of the
 * word is always accepted.
 */
const IRREGULAR: Record<string, string[]> = {
  begin: ['began', 'begun'], break: ['broke', 'broken'], bring: ['brought'],
  build: ['built'], buy: ['bought'], catch: ['caught'], choose: ['chose', 'chosen'],
  come: ['came'], do: ['did', 'done', 'does'], draw: ['drew', 'drawn'], drive: ['drove', 'driven'],
  eat: ['ate', 'eaten'], fall: ['fell', 'fallen'], feel: ['felt'], fight: ['fought'],
  find: ['found'], fly: ['flew', 'flown'], forget: ['forgot', 'forgotten'], get: ['got', 'gotten'],
  give: ['gave', 'given'], go: ['went', 'gone', 'goes'], grow: ['grew', 'grown'],
  hide: ['hid', 'hidden'], hold: ['held'], keep: ['kept'], know: ['knew', 'known'],
  lead: ['led'], leave: ['left'], lose: ['lost'], make: ['made'], mean: ['meant'],
  meet: ['met'], ride: ['rode', 'ridden'], rise: ['rose', 'risen'], run: ['ran'],
  say: ['said'], see: ['saw', 'seen'], seek: ['sought'], sell: ['sold'], send: ['sent'],
  shake: ['shook', 'shaken'], show: ['shown'], sing: ['sang', 'sung'], sink: ['sank', 'sunk'],
  speak: ['spoke', 'spoken'], spend: ['spent'], stand: ['stood'], steal: ['stole', 'stolen'],
  stick: ['stuck'], strike: ['struck'], swear: ['swore', 'sworn'], take: ['took', 'taken'],
  teach: ['taught'], tear: ['tore', 'torn'], tell: ['told'], think: ['thought'],
  throw: ['threw', 'thrown'], understand: ['understood'], wear: ['wore', 'worn'],
  win: ['won'], write: ['wrote', 'written'],
}

/**
 * Every form of a Similar word that counts as typing it: regular endings,
 * irregular past forms, and for a phrase ("put off", "give up") the same
 * forms of its first word with the rest unchanged.
 */
export function synonymForms(synonym: string): Set<string> {
  const [head, ...rest] = synonym.toLowerCase().trim().split(/\s+/)
  const tail = rest.length > 0 ? ` ${rest.join(' ')}` : ''
  const heads = formsOf(head)
  for (const f of IRREGULAR[head] ?? []) heads.add(f)
  return new Set([...heads].map((h) => h + tail))
}

/**
 * The start of the answer to show as a hint after a retry: the first letter,
 * or more when the word he typed starts the same way, so the hint always
 * tells the two apart ("ab" for "abundant" after "ample"). Never the whole word.
 */
export function retryHint(answer: string, typed: string): string {
  const a = answer.toLowerCase()
  const t = normalizeAnswer(typed)
  let shared = 0
  while (shared < a.length && shared < t.length && a[shared] === t[shared]) shared++
  return a.slice(0, Math.max(1, Math.min(shared + 1, a.length - 1)))
}

/**
 * The other words in a word's precision set that count as close: every
 * set-mate except an opposite, where either word lists the other in its
 * antonyms. Empty for a word in no set.
 */
export function closeSetMates(
  word: Pick<Word, 'word' | 'antonyms'>,
  setMembers: readonly Pick<Word, 'word' | 'antonyms'>[],
): string[] {
  return setMembers
    .filter((m) => m.word !== word.word)
    .filter((m) => !(word.antonyms ?? []).includes(m.word) && !(m.antonyms ?? []).includes(word.word))
    .map((m) => m.word)
}

/**
 * Grade a typed answer, or return null for an empty one (nothing to grade).
 * `deckForms` comes from `deckFormIndex` over the whole deck; `setMates` from
 * `closeSetMates`.
 */
export function checkFill(
  typed: string,
  word: Pick<Word, 'word' | 'synonyms'>,
  blank: Blank,
  deckForms: ReadonlyMap<string, string>,
  setMates: readonly string[] = [],
): FillResult | null {
  const t = normalizeAnswer(typed)
  if (t === '') return null
  const expected = blank.answer
  const forms = formsOf(word.word)
  forms.add(expected.toLowerCase())

  if (forms.has(t)) return { outcome: 'correct', expected }

  // Before the deck check: some synonyms are deck words too (verify lists
  // "confirm"). A synonym fits the meaning, so it earns another try, never a
  // miss. The validator keeps synonyms and distractors apart, so this can't
  // excuse a real mix-up.
  if (word.synonyms.some((s) => synonymForms(s).has(t))) return { outcome: 'synonym', expected }

  const other = deckForms.get(t)
  if (other !== undefined && other !== word.word) {
    return { outcome: setMates.includes(other) ? 'neighbor' : 'wrong', expected, otherWord: other }
  }

  for (const f of forms) {
    if (editDistance(t, f) <= slipsAllowed(f.length)) return { outcome: 'close', expected }
  }
  return { outcome: 'wrong', expected }
}
