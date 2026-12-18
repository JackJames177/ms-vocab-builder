/**
 * Definition-overlap audit for confusables (quiz distractors).
 *
 * A distractor is only fair if its definition is clearly different from the
 * word's own; if they say nearly the same thing, a quiz question has two right
 * answers. This scores every (word, confusable) pair by shared content words
 * and ranks them for a human read.
 *
 * Shared words are a triage signal, not a verdict: "to look at how two things
 * are alike" (compare) and "to show how two things are different" (contrast)
 * share "two things" yet mean opposite things. So the validator only fails a
 * near-identical pair; everything above REVIEW_AT gets read and judged.
 */
import type { Word } from './word'

/** Overlap at which a pair goes on the review list. */
export const REVIEW_AT = 0.4
/** Overlap at which a pair fails the validator outright. */
export const FAIL_AT = 0.8

const STOP = new Set(
  `a an the to of or and in on at for with that is are be been being it its
   you your someone something somebody how what when where which who whom
   by from as about more than very can could would should this these those
   into out up not no do does did make makes made have has had get gets
   so some any all each other another one two way ways thing things kind
   very really just also often usually way`.split(/\s+/),
)

/** Crude stemmer: enough to match "change" / "changes" / "changing". */
function stem(t: string): string {
  return t
    .replace(/(?:ing|ed|es|s|ly)$/, '')
    .replace(/e$/, '')
}

export function contentWords(definition: string): Set<string> {
  return new Set(
    definition
      .toLowerCase()
      .split(/[^a-z]+/)
      .filter((t) => t.length > 1 && !STOP.has(t))
      .map(stem),
  )
}

/**
 * Overlap coefficient: shared content words over the smaller set. Chosen over
 * Jaccard because a short definition wholly contained in a longer one is
 * exactly the failure to catch, and Jaccard would score it low.
 */
export function overlap(a: string, b: string): number {
  const A = contentWords(a)
  const B = contentWords(b)
  if (A.size === 0 || B.size === 0) return 0
  let shared = 0
  for (const t of A) if (B.has(t)) shared += 1
  return shared / Math.min(A.size, B.size)
}

export interface OverlapPair {
  word: string
  confusable: string
  score: number
  shared: string[]
}

/** Every (word, confusable) pair at or above `threshold`, highest first. */
export function auditOverlap(words: readonly Word[], threshold = REVIEW_AT): OverlapPair[] {
  const byId = new Map(words.map((w) => [w.id, w]))
  const out: OverlapPair[] = []
  for (const w of words) {
    for (const id of w.confusableWith) {
      const c = byId.get(id)
      if (!c) continue
      const score = overlap(w.definition, c.definition)
      if (score >= threshold) {
        const B = contentWords(c.definition)
        out.push({
          word: w.word,
          confusable: c.word,
          score,
          shared: [...contentWords(w.definition)].filter((t) => B.has(t)),
        })
      }
    }
  }
  return out.sort((a, b) => b.score - a.score || a.word.localeCompare(b.word))
}
