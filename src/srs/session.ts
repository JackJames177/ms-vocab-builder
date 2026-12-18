import { isCorrect } from './scheduler'
import type { Grade, WordId } from './types'

/**
 * How many cards later a failed word reappears within the same session.
 *
 * Failing a word and not seeing it again until tomorrow wastes the moment when
 * you have just been told the answer. Five cards is far enough that you are
 * recalling rather than echoing, close enough to still be the same sitting.
 */
export const LAPSE_REINSERT_GAP = 5

export interface SessionState {
  /** Words still to study. The current card is always `queue[0]`. */
  queue: WordId[]
  /** Distinct words the session started with — the denominator for progress. */
  total: number
  /** Every grading, including repeats of failed words. */
  reviewed: number
  correct: number
}

export function startSession(order: WordId[]): SessionState {
  return { queue: [...order], total: order.length, reviewed: 0, correct: 0 }
}

export function currentWord(state: SessionState): WordId | null {
  return state.queue[0] ?? null
}

export function isFinished(state: SessionState): boolean {
  return state.queue.length === 0
}

/** Words fully cleared so far. Repeats do not advance this. */
export function completed(state: SessionState): number {
  return state.total - state.queue.length
}

/**
 * Grade the current card and move on.
 *
 * A failed word goes back into the queue rather than out of it, so a session
 * only ends once every word has been recalled at least once.
 */
export function advance(state: SessionState, grade: Grade): SessionState {
  const [current, ...rest] = state.queue
  if (current === undefined) return state

  const queue =
    grade === 'again'
      ? [...rest.slice(0, LAPSE_REINSERT_GAP), current, ...rest.slice(LAPSE_REINSERT_GAP)]
      : rest

  return {
    queue,
    total: state.total,
    reviewed: state.reviewed + 1,
    correct: state.correct + (isCorrect(grade) ? 1 : 0),
  }
}

/** Compact interval label for the grade buttons: 3d, 2w, 6mo. */
export function formatInterval(days: number): string {
  if (days < 7) return `${days}d`
  if (days < 30) return `${Math.round(days / 7)}w`
  if (days < 365) return `${Math.round(days / 30)}mo`
  return `${(days / 365).toFixed(1)}y`
}
