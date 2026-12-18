import type { Tier, Word } from './word'
import batch01 from './words/01.json'
import batch02 from './words/02.json'
import batch03 from './words/03.json'
import batch04 from './words/04.json'
import batch05 from './words/05.json'
import batch06 from './words/06.json'
import batch07 from './words/07.json'
import batch08 from './words/08.json'

// Eight alphabetical batches of 50, following src/data/headwords.json (the
// approved list): 01–04 are the parent's core and stretch words, 05–08 the
// school words. Batches are alphabetical because look-alike words cluster
// alphabetically, so authoring in alphabetical blocks keeps most
// cross-references inside a single file.
const BATCHES = [batch01, batch02, batch03, batch04, batch05, batch06, batch07, batch08] as Word[][]

/**
 * True once all eight batches are in. Gates the validator checks that only
 * make sense at full size — tier counts, every approved word written, and how
 * far apart confusable words land in the introduction order. Flip this when
 * batch 08 lands; the gated tests must then pass.
 */
export const DECK_COMPLETE = true

/** Words per tier in the finished deck. */
export const TIER_SIZES: Record<Tier, number> = { 1: 167, 2: 33, 3: 200 }

/**
 * Canonical deck order: tier first, then alphabetical. Used for display
 * (Browse) and for any place a stable, human-scannable order is wanted.
 */
export const WORDS: Word[] = BATCHES.flat().sort(
  (a, b) => a.tier - b.tier || a.id.localeCompare(b.id),
)

export const WORD_IDS: string[] = WORDS.map((w) => w.id)

export const WORDS_BY_ID: ReadonlyMap<string, Word> = new Map(WORDS.map((w) => [w.id, w]))

/**
 * Deterministic 32-bit hash of a string (FNV-1a).
 *
 * Used to shuffle the introduction order below. A hash rather than
 * `Math.random` so the order is identical on every load and reproducible in
 * tests — the same reason the scheduler takes `today` as an argument instead
 * of reading the clock.
 */
function hashId(id: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/**
 * The order in which never-seen words are introduced: tier first (every core
 * word before any stretch word, stretch before school), then shuffled *within*
 * each tier.
 *
 * Alphabetical introduction clusters look-alike, unrelated words into the same
 * session — in the SAT deck abate / abstain / abscond all landed on day one —
 * which is exactly the similarity-based interference that makes them hard to
 * tell apart, and the exact confusion the `confusableWith` quiz distractors are
 * meant to test.
 * Scattering them across different days lets each word be learned on its own.
 *
 * Reviews are unaffected: once a word is in the system the scheduler orders it
 * by due date. This shuffle only governs first exposure.
 */
export const INTRODUCTION_IDS: string[] = [...WORDS]
  .sort((a, b) => a.tier - b.tier || hashId(a.id) - hashId(b.id) || a.id.localeCompare(b.id))
  .map((w) => w.id)

function groupBy(key: (w: Word) => string | undefined): ReadonlyMap<string, Word[]> {
  const out = new Map<string, Word[]>()
  for (const w of WORDS) {
    const k = key(w)
    if (k !== undefined) out.set(k, [...(out.get(k) ?? []), w])
  }
  return out
}

/** Root families: every deck word sharing a root key, alphabetical. */
export const ROOT_FAMILIES = groupBy((w) => w.root?.key)

/** Precision sets: every deck word in each named set, alphabetical. */
export const PRECISION_SETS = groupBy((w) => w.precisionSet?.name)
