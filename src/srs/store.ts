import { DEFAULT_CUTOFF_HOUR, addDays, type DayKey } from './day'
import { isCorrect, isMature, schedule } from './scheduler'
import { currentStreak } from './streak'
import { budgetRemaining, newRemaining } from './queue'
import type { Grade, SessionRecord, Settings, WordId, WordProgress } from './types'

// Must differ from the SAT app's 'sat-vocab/v1'. Both apps are served from
// jackjames177.github.io, and browser storage is shared per origin, not per
// path — the same key would let one app silently overwrite the other's progress.
export const STORAGE_KEY = 'ms-vocab/v1'

export const DEFAULT_SETTINGS: Settings = {
  // Shorter sessions for an 11–14-year-old. The load simulation in
  // src/sim/ checks these defaults against the daily-load pass bar; re-run it
  // (npm run sim) before changing either.
  newPerDay: 5,
  maxCardsPerDay: 20,
  dayCutoffHour: DEFAULT_CUTOFF_HOUR,
  maxIntervalDays: 180,
  fillInBlank: true,
}

export interface StoreData {
  version: 1
  progress: Record<WordId, WordProgress>
  sessions: SessionRecord[]
  settings: Settings
}

/** Only the two methods used, so tests can pass a plain object. */
export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

export function emptyStore(): StoreData {
  return { version: 1, progress: {}, sessions: [], settings: { ...DEFAULT_SETTINGS } }
}

/**
 * Read saved progress, falling back to an empty store on anything unexpected.
 *
 * This never throws. Losing study history is bad; refusing to open the app at
 * all because one key is malformed is worse.
 */
export function load(storage: StorageLike): StoreData {
  let raw: string | null
  try {
    raw = storage.getItem(STORAGE_KEY)
  } catch {
    return emptyStore()
  }
  if (raw === null) return emptyStore()

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return emptyStore()
  }

  if (typeof parsed !== 'object' || parsed === null) return emptyStore()
  const d = parsed as Partial<StoreData>
  if (d.version !== 1) return emptyStore()

  return {
    version: 1,
    progress: typeof d.progress === 'object' && d.progress !== null ? d.progress : {},
    sessions: Array.isArray(d.sessions) ? d.sessions : [],
    // Merged rather than replaced, so a setting added in a later version gets
    // its default instead of `undefined` on an existing save.
    settings: { ...DEFAULT_SETTINGS, ...(d.settings ?? {}) },
  }
}

export type SaveResult = { ok: true } | { ok: false; reason: string }

export function save(storage: StorageLike, data: StoreData): SaveResult {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data))
    return { ok: true }
  } catch (e) {
    // Safari throws on setItem in private browsing and when over quota. The
    // caller surfaces this rather than silently dropping the session.
    return { ok: false, reason: e instanceof Error ? e.message : 'storage unavailable' }
  }
}

function upsertSession(
  sessions: SessionRecord[],
  today: DayKey,
  delta: Omit<SessionRecord, 'date'>,
): SessionRecord[] {
  const i = sessions.findIndex((s) => s.date === today)
  if (i === -1) {
    return [...sessions, { date: today, ...delta }].sort((a, b) => a.date.localeCompare(b.date))
  }
  const cur = sessions[i]
  const next = [...sessions]
  next[i] = {
    date: today,
    reviewed: cur.reviewed + delta.reviewed,
    correct: cur.correct + delta.correct,
    newIntroduced: cur.newIntroduced + delta.newIntroduced,
  }
  return next
}

/**
 * Record one graded review. Returns a new StoreData; the input is untouched,
 * so React state updates and undo both stay straightforward.
 */
export function applyReview(
  data: StoreData,
  wordId: WordId,
  grade: Grade,
  today: DayKey,
): StoreData {
  const prev = data.progress[wordId] ?? null

  return {
    ...data,
    progress: { ...data.progress, [wordId]: schedule(prev, grade, today, data.settings) },
    sessions: upsertSession(data.sessions, today, {
      reviewed: 1,
      correct: isCorrect(grade) ? 1 : 0,
      newIntroduced: prev === null ? 1 : 0,
    }),
  }
}

export interface Summary {
  /** Due reviews this session will serve — already limited by the budget. */
  dueCount: number
  newAvailable: number
  /** Due reviews held back by the budget; they lead tomorrow's queue. */
  deferred: number
  learning: number
  mastered: number
  streak: number
  /** Reviews already done today — what the progress ring fills against. */
  reviewedToday: number
}

/** Everything the Today screen displays, derived from the store. */
export function summarize(data: StoreData, wordIds: WordId[], today: DayKey): Summary {
  let dueCount = 0
  let learning = 0
  let mastered = 0
  let seen = 0

  for (const id of wordIds) {
    const p = data.progress[id]
    if (p === undefined) continue
    seen += 1
    if (p.due <= today) dueCount += 1
    if (isMature(p)) mastered += 1
    else learning += 1
  }

  // Apply the daily budget the same way buildQueue does — reviews first, new
  // words in whatever room is left — so the Today screen promises exactly what
  // a session will actually serve.
  const budget = budgetRemaining(data.sessions, data.settings, today)
  const dueToday = Math.min(dueCount, budget)
  const roomForNew = Math.max(0, budget - dueToday)

  const unseen = wordIds.length - seen
  return {
    dueCount: dueToday,
    newAvailable: Math.min(
      unseen,
      newRemaining(data.sessions, data.settings, today),
      roomForNew,
    ),
    deferred: dueCount - dueToday,
    learning,
    mastered,
    streak: currentStreak(data.sessions, today),
    reviewedToday: data.sessions.find((s) => s.date === today)?.reviewed ?? 0,
  }
}

export interface ForecastDay {
  date: DayKey
  count: number
}

/**
 * How many reviews fall on each of the next `days` days.
 *
 * Day 0 absorbs everything overdue, so the first bar shows the real workload
 * rather than hiding a backlog behind an optimistic zero.
 */
export function forecast(
  data: StoreData,
  wordIds: WordId[],
  today: DayKey,
  days: number,
): ForecastDay[] {
  const out: ForecastDay[] = []
  for (let i = 0; i < days; i++) out.push({ date: addDays(today, i), count: 0 })

  const lastDate = out[out.length - 1]?.date
  for (const id of wordIds) {
    const p = data.progress[id]
    if (p === undefined) continue
    if (p.due <= today) out[0].count += 1
    else if (lastDate !== undefined && p.due <= lastDate) {
      const slot = out.find((d) => d.date === p.due)
      if (slot) slot.count += 1
    }
  }
  return out
}

/** Reviews and accuracy across the whole history. */
export function lifetime(data: StoreData): { reviewed: number; correct: number } {
  return data.sessions.reduce(
    (acc, s) => ({ reviewed: acc.reviewed + s.reviewed, correct: acc.correct + s.correct }),
    { reviewed: 0, correct: 0 },
  )
}
