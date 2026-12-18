import { DEFAULT_SETTINGS, emptyStore, type StoreData } from './store'
import type { SessionRecord, Settings, WordProgress } from './types'

/**
 * A progress export.
 *
 * `kind` and `app` tag the file so an accidental import of some other JSON
 * (or a future incompatible format) is rejected with a clear message rather
 * than silently loaded as an empty store.
 */
export interface ExportEnvelope {
  app: 'ms-vocab'
  kind: 'progress-export'
  schema: 1
  exportedAt: string
  data: StoreData
}

// Must differ from the SAT app's 'sat-vocab', so a sibling's export file is
// rejected here instead of replacing this student's progress.
const EXPORT_APP = 'ms-vocab'
/** The SAT app's tag, recognised only to give a clearer rejection message. */
const SIBLING_APP = 'sat-vocab'
const EXPORT_KIND = 'progress-export'

/** Serialize the store into a downloadable, human-readable JSON string. */
export function serialize(data: StoreData, exportedAt: string): string {
  const envelope: ExportEnvelope = {
    app: EXPORT_APP,
    kind: EXPORT_KIND,
    schema: 1,
    exportedAt,
    data,
  }
  return JSON.stringify(envelope, null, 2)
}

/** A filename stamped with the date, e.g. word-builder-progress-2026-07-23.json. */
export function exportFilename(exportedAt: string): string {
  const day = exportedAt.slice(0, 10)
  return `word-builder-progress-${day}.json`
}

export type ImportResult =
  | { ok: true; data: StoreData; summary: ImportSummary }
  | { ok: false; error: string }

export interface ImportSummary {
  words: number
  sessions: number
  exportedAt: string | null
}

function isProgressShape(p: unknown): p is WordProgress {
  if (typeof p !== 'object' || p === null) return false
  const r = p as Record<string, unknown>
  return (
    typeof r.ease === 'number' &&
    typeof r.intervalDays === 'number' &&
    typeof r.due === 'string' &&
    typeof r.reps === 'number' &&
    typeof r.lapses === 'number'
  )
}

function isSessionShape(s: unknown): s is SessionRecord {
  if (typeof s !== 'object' || s === null) return false
  const r = s as Record<string, unknown>
  return (
    typeof r.date === 'string' &&
    typeof r.reviewed === 'number' &&
    typeof r.correct === 'number' &&
    typeof r.newIntroduced === 'number'
  )
}

/**
 * Parse and validate an uploaded file into a StoreData.
 *
 * Import replaces all local progress, so it validates strictly and rejects
 * with an explanation on anything wrong — a bad import silently wiping a real
 * study history would be the worst failure this app has.
 *
 * Unknown or malformed records are dropped rather than failing the whole
 * import, so one bad row in an otherwise good file does not lose everything.
 */
export function parseImport(text: string): ImportResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' }
  }

  if (typeof parsed !== 'object' || parsed === null) {
    return { ok: false, error: 'That file does not contain progress data.' }
  }
  const env = parsed as Partial<ExportEnvelope>

  // Read untyped: the envelope type only admits this app's own tag.
  if ((parsed as { app?: unknown }).app === SIBLING_APP) {
    return {
      ok: false,
      error: 'That file is from the SAT Vocab app, not Word Builder. Nothing was changed.',
    }
  }
  if (env.app !== EXPORT_APP || env.kind !== EXPORT_KIND) {
    return { ok: false, error: 'That file is not a Word Builder progress export.' }
  }
  if (env.schema !== 1) {
    return {
      ok: false,
      error: `This export uses format v${env.schema ?? '?'}, which this version can't read.`,
    }
  }
  if (typeof env.data !== 'object' || env.data === null) {
    return { ok: false, error: 'The export is missing its progress data.' }
  }

  const rawData = env.data as Partial<StoreData>

  // Keep only well-formed progress records.
  const progress: Record<string, WordProgress> = {}
  const rawProgress = rawData.progress
  if (typeof rawProgress === 'object' && rawProgress !== null) {
    for (const [id, p] of Object.entries(rawProgress)) {
      if (isProgressShape(p)) {
        progress[id] = { ...p, lastReviewed: typeof p.lastReviewed === 'string' ? p.lastReviewed : null }
      }
    }
  }

  const sessions: SessionRecord[] = Array.isArray(rawData.sessions)
    ? rawData.sessions.filter(isSessionShape).sort((a, b) => a.date.localeCompare(b.date))
    : []

  // Settings are merged over defaults so a missing or partial settings block
  // still yields a usable, fully-populated configuration.
  const settings: Settings = {
    ...DEFAULT_SETTINGS,
    ...(typeof rawData.settings === 'object' && rawData.settings !== null
      ? sanitizeSettings(rawData.settings as Partial<Settings>)
      : {}),
  }

  const data: StoreData = { ...emptyStore(), progress, sessions, settings }
  return {
    ok: true,
    data,
    summary: {
      words: Object.keys(progress).length,
      sessions: sessions.length,
      exportedAt: typeof env.exportedAt === 'string' ? env.exportedAt : null,
    },
  }
}

/** Accept only well-typed settings (positive numbers, true/false); ignore anything else. */
function sanitizeSettings(s: Partial<Settings>): Partial<Settings> {
  const out: Partial<Settings> = {}
  if (typeof s.newPerDay === 'number' && s.newPerDay > 0) out.newPerDay = Math.floor(s.newPerDay)
  if (typeof s.maxCardsPerDay === 'number' && s.maxCardsPerDay > 0) {
    out.maxCardsPerDay = Math.floor(s.maxCardsPerDay)
  }
  if (typeof s.dayCutoffHour === 'number' && s.dayCutoffHour >= 0 && s.dayCutoffHour < 24) {
    out.dayCutoffHour = Math.floor(s.dayCutoffHour)
  }
  if (typeof s.maxIntervalDays === 'number' && s.maxIntervalDays > 0) {
    out.maxIntervalDays = Math.floor(s.maxIntervalDays)
  }
  if (typeof s.fillInBlank === 'boolean') out.fillInBlank = s.fillInBlank
  return out
}
