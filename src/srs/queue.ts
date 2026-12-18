import { isOnOrBefore, type DayKey } from './day'
import { isMature } from './scheduler'
import type { Settings, SessionRecord, WordId, WordProgress } from './types'

export interface Queue {
  /** Due words this session will serve, most overdue first, within budget. */
  due: WordId[]
  /** Never-seen words, within both the new-word cap and the leftover budget. */
  fresh: WordId[]
  /** The order to actually study in: `due` and `fresh` interleaved. */
  order: WordId[]
  /**
   * Due reviews held back by the daily budget. They stay due and come first
   * tomorrow — this is a deferral, not a drop, and the count is surfaced so a
   * heavy day is visible rather than silently truncated.
   */
  deferred: number
}

export interface QueueInput {
  /**
   * Every word in the deck, in *introduction order* — new words are taken from
   * the front of this list, so its order decides which unseen words appear
   * first. Due reviews are re-sorted by date and don't depend on it. Pass
   * INTRODUCTION_IDS (tier-first, shuffled within tier), not the display order.
   */
  wordIds: WordId[]
  progress: Record<WordId, WordProgress>
  sessions: SessionRecord[]
  settings: Settings
  today: DayKey
}

/**
 * Spread new words evenly through the due reviews.
 *
 * Front-loading them means a session opens with its hardest stretch, which is
 * where people quit; back-loading means new words get learned while tired.
 */
function interleave(due: WordId[], fresh: WordId[]): WordId[] {
  if (fresh.length === 0) return [...due]
  if (due.length === 0) return [...fresh]

  const out: WordId[] = []
  const gap = due.length / fresh.length
  let f = 0

  for (let i = 0; i < due.length; i++) {
    out.push(due[i])
    while (f < fresh.length && (f + 1) * gap <= i + 1) {
      out.push(fresh[f])
      f += 1
    }
  }
  while (f < fresh.length) {
    out.push(fresh[f])
    f += 1
  }
  return out
}

/** How many new words today's cap still allows. */
export function newRemaining(
  sessions: SessionRecord[],
  settings: Settings,
  today: DayKey,
): number {
  const introduced = sessions.find((s) => s.date === today)?.newIntroduced ?? 0
  return Math.max(0, settings.newPerDay - introduced)
}

/**
 * Cards today's budget still allows.
 *
 * Counted in gradings rather than distinct words, so a word you fail and see
 * again costs what it actually costs. A day full of lapses therefore ends
 * sooner, which is the right behaviour when the point is to avoid overload.
 */
export function budgetRemaining(
  sessions: SessionRecord[],
  settings: Settings,
  today: DayKey,
): number {
  const done = sessions.find((s) => s.date === today)?.reviewed ?? 0
  return Math.max(0, settings.maxCardsPerDay - done)
}

/** Every word due on or before `today`, most overdue first. */
function dueWords(
  wordIds: WordId[],
  progress: Record<WordId, WordProgress>,
  today: DayKey,
): WordId[] {
  return wordIds
    .filter((id) => {
      const p = progress[id]
      return p !== undefined && isOnOrBefore(p.due, today)
    })
    // Most overdue first, then by id so the order is stable across reloads.
    .sort((a, b) => progress[a].due.localeCompare(progress[b].due) || a.localeCompare(b))
}

/**
 * Due reviews sitting past today's budget, for the "keep going" option.
 *
 * The budget is meant to stop a session feeling endless, not to lock you out
 * of your own deck — so the deferred cards stay reachable on demand. These are
 * ordinary reviews and update the schedule normally.
 */
export function overflowReviews(
  wordIds: WordId[],
  progress: Record<WordId, WordProgress>,
  sessions: SessionRecord[],
  settings: Settings,
  today: DayKey,
  cap: number,
): WordId[] {
  const budget = budgetRemaining(sessions, settings, today)
  return dueWords(wordIds, progress, today).slice(budget, budget + cap)
}

export function buildQueue({
  wordIds,
  progress,
  sessions,
  settings,
  today,
}: QueueInput): Queue {
  const budget = budgetRemaining(sessions, settings, today)
  const allDue = dueWords(wordIds, progress, today)

  // Reviews claim the budget before new words do. Protecting words already
  // invested in matters more than starting new ones, and it's what keeps the
  // review pile from compounding out of control.
  const due = allDue.slice(0, budget)
  const roomForNew = Math.max(0, budget - due.length)

  const fresh = wordIds
    .filter((id) => progress[id] === undefined)
    .slice(0, Math.min(newRemaining(sessions, settings, today), roomForNew))

  return {
    due,
    fresh,
    order: interleave(due, fresh),
    deferred: allDue.length - due.length,
  }
}

/**
 * The next `count` never-seen words, ignoring today's new-word cap.
 *
 * Backs the "learn more today" option: unlike buildQueue's `fresh`, this
 * deliberately bypasses the daily limit because the user is opting in to extra
 * new material. These are real introductions and update the schedule normally.
 */
export function extraNewWords(
  introductionIds: WordId[],
  progress: Record<WordId, WordProgress>,
  count: number,
): WordId[] {
  return introductionIds.filter((id) => progress[id] === undefined).slice(0, count)
}

/**
 * Up to `cap` seen-but-not-yet-mastered words, for a practice drill.
 *
 * Backs the "practice" option, which re-runs the card UI without writing to the
 * store — so it never touches intervals or the streak. Mastered words are left
 * out because re-drilling what you already own is the least useful practice.
 */
export function practicePool(
  introductionIds: WordId[],
  progress: Record<WordId, WordProgress>,
  cap: number,
): WordId[] {
  return introductionIds
    .filter((id) => {
      const p = progress[id]
      return p !== undefined && !isMature(p)
    })
    .slice(0, cap)
}
