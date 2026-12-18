import { describe, expect, it } from 'vitest'
import { exportFilename, parseImport, serialize } from './transfer'
import { DEFAULT_SETTINGS, applyReview, emptyStore } from './store'
import type { StoreData } from './store'

const AT = '2026-07-23T14:30:00.000Z'

function populated(): StoreData {
  let d = applyReview(emptyStore(), 'abate', 'good', '2026-07-21')
  d = applyReview(d, 'brusque', 'again', '2026-07-22')
  d = applyReview(d, 'abate', 'easy', '2026-07-23')
  return d
}

describe('serialize', () => {
  it('produces valid, pretty-printed JSON', () => {
    const text = serialize(populated(), AT)
    expect(text).toContain('\n')
    expect(() => JSON.parse(text)).not.toThrow()
  })

  it('tags the file so foreign JSON can be rejected on import', () => {
    const env = JSON.parse(serialize(emptyStore(), AT))
    expect(env.app).toBe('ms-vocab')
    expect(env.kind).toBe('progress-export')
    expect(env.schema).toBe(1)
    expect(env.exportedAt).toBe(AT)
  })
})

describe('exportFilename', () => {
  it('stamps the date', () => {
    expect(exportFilename(AT)).toBe('word-builder-progress-2026-07-23.json')
  })
})

describe('parseImport — round trip', () => {
  it('recovers exactly what was exported', () => {
    const original = populated()
    const result = parseImport(serialize(original, AT))
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.data.progress).toEqual(original.progress)
      expect(result.data.sessions).toEqual(original.sessions)
      expect(result.data.settings).toEqual(original.settings)
    }
  })

  it('reports an accurate summary', () => {
    const result = parseImport(serialize(populated(), AT))
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.summary.words).toBe(2) // abate, brusque
      expect(result.summary.sessions).toBe(3)
      expect(result.summary.exportedAt).toBe(AT)
    }
  })
})

describe('parseImport — rejection', () => {
  it('rejects non-JSON', () => {
    const r = parseImport('{ this is not json')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/not valid JSON/i)
  })

  it('rejects a JSON primitive', () => {
    expect(parseImport('42').ok).toBe(false)
    expect(parseImport('"hello"').ok).toBe(false)
    expect(parseImport('null').ok).toBe(false)
  })

  it('rejects JSON from a different app', () => {
    const r = parseImport(JSON.stringify({ some: 'other file', data: {} }))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/not a Word Builder/i)
  })

  it("rejects the SAT app's export file, so a sibling's progress can't replace this one", () => {
    // Exactly what the SAT app writes (its EXPORT_APP is 'sat-vocab'), with
    // real progress inside — the case that matters on a shared family iPad.
    const satExport = JSON.stringify({
      app: 'sat-vocab',
      kind: 'progress-export',
      schema: 1,
      exportedAt: AT,
      data: populated(),
    })
    const r = parseImport(satExport)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/SAT Vocab app/)
  })

  it('rejects a newer schema version it cannot read', () => {
    const r = parseImport(
      JSON.stringify({ app: 'ms-vocab', kind: 'progress-export', schema: 2, data: {} }),
    )
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/v2/)
  })

  it('rejects a tagged file with no data block', () => {
    const r = parseImport(JSON.stringify({ app: 'ms-vocab', kind: 'progress-export', schema: 1 }))
    expect(r.ok).toBe(false)
  })
})

describe('parseImport — resilience', () => {
  it('drops malformed progress records but keeps good ones', () => {
    const env = {
      app: 'ms-vocab',
      kind: 'progress-export',
      schema: 1,
      data: {
        progress: {
          good: { ease: 2.5, intervalDays: 3, due: '2026-07-25', reps: 2, lapses: 0, lastReviewed: '2026-07-22' },
          bad: { ease: 'oops' }, // wrong types
          alsoBad: null,
        },
        sessions: [],
        settings: DEFAULT_SETTINGS,
      },
    }
    const r = parseImport(JSON.stringify(env))
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(Object.keys(r.data.progress)).toEqual(['good'])
    }
  })

  it('drops malformed session rows and sorts the survivors', () => {
    const env = {
      app: 'ms-vocab',
      kind: 'progress-export',
      schema: 1,
      data: {
        progress: {},
        sessions: [
          { date: '2026-07-23', reviewed: 5, correct: 4, newIntroduced: 2 },
          { date: 'not-a-session' },
          { date: '2026-07-21', reviewed: 3, correct: 3, newIntroduced: 1 },
        ],
        settings: DEFAULT_SETTINGS,
      },
    }
    const r = parseImport(JSON.stringify(env))
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.data.sessions.map((s) => s.date)).toEqual(['2026-07-21', '2026-07-23'])
    }
  })

  it('backfills a missing lastReviewed to null', () => {
    const env = {
      app: 'ms-vocab',
      kind: 'progress-export',
      schema: 1,
      data: {
        progress: { w: { ease: 2.5, intervalDays: 1, due: '2026-07-24', reps: 1, lapses: 0 } },
        sessions: [],
        settings: DEFAULT_SETTINGS,
      },
    }
    const r = parseImport(JSON.stringify(env))
    expect(r.ok).toBe(true)
    if (r.ok) expect(r.data.progress.w.lastReviewed).toBe(null)
  })

  it('fills defaults for missing or invalid settings', () => {
    const env = {
      app: 'ms-vocab',
      kind: 'progress-export',
      schema: 1,
      data: {
        progress: {},
        sessions: [],
        settings: { newPerDay: -5, maxIntervalDays: 'huge' },
      },
    }
    const r = parseImport(JSON.stringify(env))
    expect(r.ok).toBe(true)
    if (r.ok) {
      // Invalid values are ignored, defaults win.
      expect(r.data.settings.newPerDay).toBe(DEFAULT_SETTINGS.newPerDay)
      expect(r.data.settings.maxIntervalDays).toBe(DEFAULT_SETTINGS.maxIntervalDays)
    }
  })

  it('keeps a fill-in-the-blank choice only when it is true or false', () => {
    const envWith = (fillInBlank: unknown) =>
      JSON.stringify({
        app: 'ms-vocab',
        kind: 'progress-export',
        schema: 1,
        data: { progress: {}, sessions: [], settings: { fillInBlank } },
      })
    const off = parseImport(envWith(false))
    expect(off.ok && off.data.settings.fillInBlank).toBe(false)
    const junk = parseImport(envWith('no'))
    expect(junk.ok && junk.data.settings.fillInBlank).toBe(DEFAULT_SETTINGS.fillInBlank)
  })

  it('accepts a valid custom newPerDay', () => {
    const env = {
      app: 'ms-vocab',
      kind: 'progress-export',
      schema: 1,
      data: { progress: {}, sessions: [], settings: { newPerDay: 25 } },
    }
    const r = parseImport(JSON.stringify(env))
    expect(r.ok && r.data.settings.newPerDay === 25).toBe(true)
  })
})
