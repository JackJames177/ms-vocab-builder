import { addDays, type DayKey } from './day'
import type { Grade, Settings, WordProgress } from './types'

export const INITIAL_EASE = 2.5
export const MIN_EASE = 1.3
export const MAX_EASE = 3.0

/**
 * Interval at which a word counts as "mastered" on the stats screen. Words
 * scheduled three weeks out have survived enough successful recalls that
 * they're no longer the ones costing daily time.
 */
export const MATURE_INTERVAL_DAYS = 21

function clampEase(ease: number): number {
  const clamped = Math.min(MAX_EASE, Math.max(MIN_EASE, ease))
  // Rounded on every write so repeated ±0.15 steps can't accumulate binary
  // float drift into the stored value.
  return Math.round(clamped * 100) / 100
}

const BLANK: WordProgress = {
  ease: INITIAL_EASE,
  intervalDays: 0,
  due: '',
  reps: 0,
  lapses: 0,
  lastReviewed: null,
}

/**
 * Advance one word's schedule. Pure: same inputs always give the same output,
 * and `today` is passed in rather than read from the clock so tests can walk a
 * card across months without faking timers.
 *
 * `prev` is null for a word being seen for the first time.
 */
export function schedule(
  prev: WordProgress | null,
  grade: Grade,
  today: DayKey,
  settings: Settings,
): WordProgress {
  const p = prev ?? BLANK
  let { ease, intervalDays, reps, lapses } = p

  switch (grade) {
    case 'again':
      ease = clampEase(ease - 0.2)
      // Only a word that had been learned can lapse. Failing a word on first
      // sight is just not knowing it yet, and shouldn't mark it as leech-prone.
      if (prev !== null && prev.reps > 0) lapses += 1
      reps = 0
      intervalDays = 1
      break

    case 'hard':
      ease = clampEase(ease - 0.15)
      // 1.2 rather than the ease factor: "hard" should grow the interval
      // slower than "good" no matter how easy the word has been historically.
      intervalDays = reps === 0 ? 1 : Math.max(1, Math.round(intervalDays * 1.2))
      reps += 1
      break

    case 'good':
      // Fixed early steps. Multiplying a 0-day interval by ease would leave a
      // brand-new word due the same day forever.
      intervalDays = reps === 0 ? 1 : reps === 1 ? 3 : Math.round(intervalDays * ease)
      reps += 1
      break

    case 'easy':
      ease = clampEase(ease + 0.15)
      intervalDays = reps === 0 ? 3 : reps === 1 ? 5 : Math.round(intervalDays * ease * 1.3)
      reps += 1
      break
  }

  intervalDays = Math.min(intervalDays, settings.maxIntervalDays)

  return {
    ease,
    intervalDays,
    due: addDays(today, intervalDays),
    reps,
    lapses,
    lastReviewed: today,
  }
}

/** Anything but `again` counts as recalled, for session accuracy stats. */
export function isCorrect(grade: Grade): boolean {
  return grade !== 'again'
}

export function isMature(p: WordProgress): boolean {
  return p.intervalDays >= MATURE_INTERVAL_DAYS
}
