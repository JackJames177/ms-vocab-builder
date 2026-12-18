import type { DayKey } from './day'

export type WordId = string

/**
 * How well the word was recalled.
 *
 * Every study mode maps its own outcome onto these four values — that mapping
 * is the caller's job, which is what keeps the scheduler independent of any
 * one screen. Flashcards use the button the user tapped. A quiz will map a
 * wrong answer to `again`, a slow correct answer to `hard`, and a fast one to
 * `good`.
 */
export type Grade = 'again' | 'hard' | 'good' | 'easy'

/** Scheduling state for one word. Absent from the store until first reviewed. */
export interface WordProgress {
  /** SM-2 ease factor. Higher means intervals grow faster. */
  ease: number
  intervalDays: number
  due: DayKey
  /** Consecutive successful reviews. Reset to 0 by a lapse. */
  reps: number
  /** Lifetime count of forgetting a word that had been learned. */
  lapses: number
  lastReviewed: DayKey | null
}

/** One row per study day. Append-only — this is the history streaks are built from. */
export interface SessionRecord {
  date: DayKey
  reviewed: number
  correct: number
  newIntroduced: number
}

export interface Settings {
  /** Ceiling on words introduced per day, before the daily budget is applied. */
  newPerDay: number
  /**
   * Hard ceiling on cards served per day — the main lever on daily workload.
   *
   * Reviews fill this budget first (most overdue first) and new words take
   * whatever room is left. That ordering is what keeps the load bounded: new
   * words are the source of every future review, so throttling them when the
   * review pile is heavy stops the compounding that otherwise pushes a daily
   * session past 100 cards by week four.
   *
   * Overflow reviews are deferred to tomorrow rather than dropped, and because
   * new words automatically fall to zero on heavy days, the backlog drains
   * instead of spiralling.
   */
  maxCardsPerDay: number
  dayCutoffHour: number
  /**
   * Ceiling on any interval. Kept at the SAT app's 180 days: there is no exam
   * date here, but a deck meant to last through 8th grade should still bring
   * each known word back about twice a year rather than park it for years.
   */
  maxIntervalDays: number
  /**
   * Review a word he has already recalled by typing it into a blank, rather
   * than flipping a flashcard. New words and words just missed stay
   * flashcards (see lib/cardMode.ts). The scheduler never sees this: a fill-in
   * maps onto the same grades a flashcard does.
   */
  fillInBlank: boolean
}
