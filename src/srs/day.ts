/**
 * Day arithmetic for the scheduler.
 *
 * Everything the scheduler does is measured in *study days*, never in hours or
 * timestamps. A study day is a `YYYY-MM-DD` string in the user's local time.
 */

/** A local calendar day, `YYYY-MM-DD`. */
export type DayKey = string

/**
 * A study day rolls over at 4am local, not midnight.
 *
 * A student reviewing at 1am is finishing the previous day, not starting the
 * next one. With a midnight boundary that session lands on tomorrow's log,
 * which breaks the streak they were actually maintaining and double-counts the
 * new-word cap across a single sitting.
 */
export const DEFAULT_CUTOFF_HOUR = 4

function toKey(d: Date): DayKey {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function fromKey(key: DayKey): Date {
  const [y, m, d] = key.split('-').map(Number)
  // Local-time construction, so DST shifts stay invisible to callers.
  return new Date(y, m - 1, d)
}

/** The study day that `now` falls within. */
export function dayKey(now: Date, cutoffHour: number = DEFAULT_CUTOFF_HOUR): DayKey {
  const shifted = new Date(now.getTime())
  shifted.setHours(shifted.getHours() - cutoffHour)
  return toKey(shifted)
}

/** `key` shifted by `n` days (negative goes backwards). */
export function addDays(key: DayKey, n: number): DayKey {
  const d = fromKey(key)
  d.setDate(d.getDate() + n)
  return toKey(d)
}

/**
 * Whole days from `a` to `b`. Rounds, so the 23- and 25-hour days at a DST
 * boundary still count as one day apart.
 */
export function daysBetween(a: DayKey, b: DayKey): number {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86_400_000)
}

/** True when `key` is on or before `today`. */
export function isOnOrBefore(key: DayKey, today: DayKey): boolean {
  return key <= today // ISO date strings sort lexicographically
}
