import { addDays, type DayKey } from './day'
import type { SessionRecord } from './types'

function studiedDays(sessions: SessionRecord[]): Set<DayKey> {
  // A logged day with no reviews (opened the app, studied nothing) doesn't
  // count toward a streak.
  return new Set(sessions.filter((s) => s.reviewed > 0).map((s) => s.date))
}

/**
 * Consecutive study days ending today.
 *
 * Yesterday counts as the anchor when today hasn't been studied yet. Otherwise
 * every streak would read 0 each morning until the first review, which is
 * exactly when the number is supposed to be motivating.
 */
export function currentStreak(sessions: SessionRecord[], today: DayKey): number {
  const studied = studiedDays(sessions)
  let cursor = studied.has(today) ? today : addDays(today, -1)

  let count = 0
  while (studied.has(cursor)) {
    count += 1
    cursor = addDays(cursor, -1)
  }
  return count
}

/** Longest run of consecutive study days in the whole history. */
export function longestStreak(sessions: SessionRecord[]): number {
  const studied = [...studiedDays(sessions)].sort()
  if (studied.length === 0) return 0

  let best = 1
  let run = 1
  for (let i = 1; i < studied.length; i++) {
    run = studied[i] === addDays(studied[i - 1], 1) ? run + 1 : 1
    if (run > best) best = run
  }
  return best
}
