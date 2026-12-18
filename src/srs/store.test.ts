import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SETTINGS,
  STORAGE_KEY,
  type StorageLike,
  type StoreData,
  applyReview,
  emptyStore,
  load,
  save,
  summarize,
} from './store'

const TODAY = '2026-07-23'

class FakeStorage implements StorageLike {
  constructor(private data: Record<string, string> = {}) {}
  getItem(key: string) {
    return this.data[key] ?? null
  }
  setItem(key: string, value: string) {
    this.data[key] = value
  }
}

/** Stands in for Safari private browsing and for a full quota. */
class FailingStorage implements StorageLike {
  getItem(): string | null {
    throw new DOMException('access denied')
  }
  setItem(): void {
    throw new DOMException('QuotaExceededError')
  }
}

describe('load', () => {
  it('returns an empty store when nothing is saved', () => {
    expect(load(new FakeStorage())).toEqual(emptyStore())
  })

  it("uses a storage key different from the SAT app's", () => {
    // Both apps are served from jackjames177.github.io and browser storage is
    // per origin, not per path. Sharing 'sat-vocab/v1' would let either app
    // overwrite the other's progress on any device that opens both.
    expect(STORAGE_KEY).not.toBe('sat-vocab/v1')
    expect(STORAGE_KEY).toBe('ms-vocab/v1')
  })

  it("never reads or writes the SAT app's saved progress", () => {
    const satProgress = JSON.stringify({ version: 1, progress: { abate: 'theirs' }, sessions: [] })
    const storage = new FakeStorage({ 'sat-vocab/v1': satProgress })
    // Loading ignores it: a fresh student starts empty, not with a sibling's deck.
    expect(load(storage)).toEqual(emptyStore())
    // Saving leaves it byte-for-byte untouched.
    save(storage, applyReview(emptyStore(), 'analyze', 'good', TODAY))
    expect(storage.getItem('sat-vocab/v1')).toBe(satProgress)
  })

  it('round-trips a saved store', () => {
    const storage = new FakeStorage()
    const data = applyReview(emptyStore(), 'abate', 'good', TODAY)
    save(storage, data)
    expect(load(storage)).toEqual(data)
  })

  it('recovers from corrupt JSON instead of throwing', () => {
    // Opening to a blank deck is recoverable. Failing to boot is not.
    const storage = new FakeStorage({ [STORAGE_KEY]: '{not json' })
    expect(load(storage)).toEqual(emptyStore())
  })

  it('recovers from a non-object payload', () => {
    expect(load(new FakeStorage({ [STORAGE_KEY]: '"hello"' }))).toEqual(emptyStore())
    expect(load(new FakeStorage({ [STORAGE_KEY]: 'null' }))).toEqual(emptyStore())
  })

  it('ignores a store written by an unknown version', () => {
    const storage = new FakeStorage({ [STORAGE_KEY]: JSON.stringify({ version: 99 }) })
    expect(load(storage)).toEqual(emptyStore())
  })

  it('fills in settings missing from an older save', () => {
    // A save written before `maxIntervalDays` existed must not load it as
    // undefined — that would silently disable the interval cap.
    const storage = new FakeStorage({
      [STORAGE_KEY]: JSON.stringify({
        version: 1,
        progress: {},
        sessions: [],
        settings: { newPerDay: 25 },
      }),
    })
    const loaded = load(storage)
    expect(loaded.settings.newPerDay).toBe(25)
    expect(loaded.settings.maxIntervalDays).toBe(DEFAULT_SETTINGS.maxIntervalDays)
    expect(loaded.settings.dayCutoffHour).toBe(DEFAULT_SETTINGS.dayCutoffHour)
  })

  it('does not throw when storage itself is unavailable', () => {
    expect(load(new FailingStorage())).toEqual(emptyStore())
  })
})

describe('save', () => {
  it('reports success', () => {
    expect(save(new FakeStorage(), emptyStore())).toEqual({ ok: true })
  })

  it('reports failure rather than throwing when the quota is exceeded', () => {
    const result = save(new FailingStorage(), emptyStore())
    expect(result.ok).toBe(false)
  })
})

describe('applyReview', () => {
  it('does not mutate the store it is given', () => {
    const before = emptyStore()
    const snapshot = JSON.parse(JSON.stringify(before))
    applyReview(before, 'abate', 'good', TODAY)
    expect(before).toEqual(snapshot)
  })

  it('logs the day the first time a word is reviewed', () => {
    const data = applyReview(emptyStore(), 'abate', 'good', TODAY)
    expect(data.sessions).toEqual([
      { date: TODAY, reviewed: 1, correct: 1, newIntroduced: 1 },
    ])
  })

  it('accumulates into a single record per day', () => {
    let data = emptyStore()
    data = applyReview(data, 'abate', 'good', TODAY)
    data = applyReview(data, 'brusque', 'again', TODAY)
    expect(data.sessions).toHaveLength(1)
    expect(data.sessions[0]).toEqual({
      date: TODAY,
      reviewed: 2,
      correct: 1,
      newIntroduced: 2,
    })
  })

  it('counts a word as new only on its first review', () => {
    let data = applyReview(emptyStore(), 'abate', 'good', TODAY)
    data = applyReview(data, 'abate', 'good', TODAY)
    expect(data.sessions[0].newIntroduced).toBe(1)
    expect(data.sessions[0].reviewed).toBe(2)
  })

  it('keeps day records sorted even when logged out of order', () => {
    let data = applyReview(emptyStore(), 'a', 'good', '2026-07-23')
    data = applyReview(data, 'b', 'good', '2026-07-21')
    expect(data.sessions.map((s) => s.date)).toEqual(['2026-07-21', '2026-07-23'])
  })

  it('preserves history across days so a streak can be computed later', () => {
    // The whole reason the log exists: this is not reconstructible after the fact.
    let data = emptyStore()
    for (const d of ['2026-07-20', '2026-07-21', '2026-07-22', TODAY]) {
      data = applyReview(data, `w-${d}`, 'good', d)
    }
    expect(data.sessions).toHaveLength(4)
    expect(summarize(data, [], TODAY).streak).toBe(4)
  })
})

describe('summarize', () => {
  const wordIds = ['a', 'b', 'c', 'd']

  it('reports zeros for an untouched deck', () => {
    expect(summarize(emptyStore(), wordIds, TODAY)).toEqual({
      dueCount: 0,
      newAvailable: 4,
      deferred: 0,
      learning: 0,
      mastered: 0,
      streak: 0,
      reviewedToday: 0,
    })
  })

  it('caps the day at the card budget, deferring the overflow', () => {
    // 8 due words against a 5-card budget: 5 served, 3 held for tomorrow, and
    // no room left for new words.
    const ids = Array.from({ length: 8 }, (_, i) => `w${i}`)
    const data: StoreData = {
      ...emptyStore(),
      settings: { ...DEFAULT_SETTINGS, maxCardsPerDay: 5, newPerDay: 10 },
      progress: Object.fromEntries(
        ids.map((id) => [
          id,
          { ease: 2.5, intervalDays: 3, due: TODAY, reps: 2, lapses: 0, lastReviewed: TODAY },
        ]),
      ),
    }
    const s = summarize(data, [...ids, 'unseen1', 'unseen2'], TODAY)
    expect(s.dueCount).toBe(5)
    expect(s.deferred).toBe(3)
    expect(s.newAvailable).toBe(0)
  })

  it('counts reviews done today', () => {
    let data = applyReview(emptyStore(), 'a', 'good', TODAY)
    data = applyReview(data, 'b', 'again', TODAY)
    data = applyReview(data, 'c', 'good', '2026-07-22')
    expect(summarize(data, wordIds, TODAY).reviewedToday).toBe(2)
  })

  it('never offers more new words than the deck holds', () => {
    // Cap is 10 but only 4 words exist.
    expect(summarize(emptyStore(), wordIds, TODAY).newAvailable).toBe(4)
  })

  it('splits learning from mastered at the maturity threshold', () => {
    const data: StoreData = {
      ...emptyStore(),
      progress: {
        a: { ease: 2.5, intervalDays: 3, due: TODAY, reps: 2, lapses: 0, lastReviewed: TODAY },
        b: { ease: 2.5, intervalDays: 30, due: '2026-08-20', reps: 6, lapses: 0, lastReviewed: TODAY },
      },
    }
    const s = summarize(data, wordIds, TODAY)
    expect(s.learning).toBe(1)
    expect(s.mastered).toBe(1)
    expect(s.dueCount).toBe(1)
    expect(s.newAvailable).toBe(2)
  })
})
