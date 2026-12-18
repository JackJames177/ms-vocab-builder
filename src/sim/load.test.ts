import { describe, expect, it } from 'vitest'
import { simulate, type Scenario, type SimResult } from './simulate'
import { DEFAULT_SETTINGS } from '../srs/store'

/**
 * Pass bar for the default settings (PLAN.md, Phase 1). Re-checked on every
 * `npm test`, so a change to a default that breaks the daily load blocks the
 * deploy. `npm run sim` prints the full report.
 */
const DECK_SIZE = 400
/** The parent's core and stretch words, introduced first. */
const PRIORITY_COUNT = 200
/** A busy (90th-percentile) day, re-shows included. */
const MAX_BUSY_DAY = 30
/**
 * A busy day in minutes. Fill-in cards take about twice as long as
 * flashcards (simulate.ts), so the card bar alone no longer bounds the time.
 * Flashcards alone run about 5½ minutes; with fill-in, about 8 to 9. Ten
 * leaves a little room and still fits before school.
 */
const MAX_BUSY_MINUTES = 10
/** A backlog must clear within two school weeks of study days. */
const MAX_BACKLOG_RUN = 10
/**
 * The parent's 200 words all introduced within 150 days (by early June from a
 * January start), even studying weekdays only, leaving the summer for review
 * before their deadline next fall.
 */
const MAX_DAYS_TO_INTRODUCE_PRIORITY = 150
/**
 * Every word introduced within a year. The 270-day bar used for a 300-word
 * deck no longer fits: at 400 words, studying weekdays only, the last school
 * words arrive around day 300. Accepted because the order puts the words with
 * a deadline first (see PLAN.md).
 */
const MAX_DAYS_TO_INTRODUCE_ALL = 365

const SEEDS = [1, 2, 3]
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6]
const WEEKDAYS = [1, 2, 3, 4, 5]
const base = { deckSize: DECK_SIZE, priorityCount: PRIORITY_COUNT, settings: DEFAULT_SETTINGS, days: 365 }
const SCENARIOS: Omit<Scenario, 'seed'>[] = [
  { ...base, name: 'every day', studyWeekdays: EVERY_DAY },
  { ...base, name: 'weekdays only', studyWeekdays: WEEKDAYS },
  // The worst case for load: after every wrong fill-in he taps "Missed it",
  // even for a word whose meaning he knew. The bars must hold here too.
  { ...base, name: 'weekdays, always "Missed it" after a wrong fill-in', studyWeekdays: WEEKDAYS, afterWrongFill: 'always-missed' },
  // Fill-in switched off in Settings: flashcards only.
  { ...base, name: 'weekdays, flashcards only', studyWeekdays: WEEKDAYS, settings: { ...DEFAULT_SETTINGS, fillInBlank: false } },
]

function report(name: string, runs: SimResult[]): string {
  const worst = <K extends keyof SimResult>(k: K, f: (v: number) => number = (v) => v) =>
    Math.max(...runs.map((r) => f((r[k] as number | null) ?? Infinity)))
  const intro = runs.map((r) => r.allIntroducedDay ?? 'never').join(', ')
  const busy = worst('busyDay')
  return [
    `${name} (${DEFAULT_SETTINGS.maxCardsPerDay} cards/day, ${DEFAULT_SETTINGS.newPerDay} new/day, ${DECK_SIZE} words, seeds ${SEEDS.join('/')})`,
    `  busy day (90th pct): ${busy} cards [bar ≤ ${MAX_BUSY_DAY}], ${worst('busyMinutes').toFixed(1)} min [bar ≤ ${MAX_BUSY_MINUTES}]`,
    `  fill-in cards: ${Math.round(worst('fillShare') * 100)}% of all cards`,
    `  heaviest day:        ${worst('maxDay')} cards`,
    `  parent's ${PRIORITY_COUNT} words introduced by day: ${runs.map((r) => r.priorityIntroducedDay ?? 'never').join(', ')}   [bar ≤ ${MAX_DAYS_TO_INTRODUCE_PRIORITY}]`,
    `  all words introduced by day: ${intro}   [bar ≤ ${MAX_DAYS_TO_INTRODUCE_ALL}]`,
    `  peak held-back reviews: ${worst('peakDeferred')}; longest backlog: ${worst('longestBacklogRun')} study days   [bar ≤ ${MAX_BACKLOG_RUN}]`,
    `  mastered after a year: ${Math.min(...runs.map((r) => r.mastered))}–${Math.max(...runs.map((r) => r.mastered))} of ${DECK_SIZE}`,
  ].join('\n')
}

describe('daily load at the default settings', () => {
  for (const sc of SCENARIOS) {
    describe(sc.name, () => {
      const runs = SEEDS.map((seed) => simulate({ ...sc, seed }))

      it('prints the report', () => {
        console.log('\n' + report(sc.name, runs))
      })

      it(`keeps a busy day at or under ${MAX_BUSY_DAY} cards`, () => {
        expect(Math.max(...runs.map((r) => r.busyDay))).toBeLessThanOrEqual(MAX_BUSY_DAY)
      })

      it(`keeps a busy day at or under ${MAX_BUSY_MINUTES} minutes`, () => {
        expect(Math.max(...runs.map((r) => r.busyMinutes))).toBeLessThanOrEqual(MAX_BUSY_MINUTES)
      })

      it(`clears any backlog within ${MAX_BACKLOG_RUN} study days`, () => {
        expect(Math.max(...runs.map((r) => r.longestBacklogRun))).toBeLessThanOrEqual(MAX_BACKLOG_RUN)
      })

      it(`introduces the parent's ${PRIORITY_COUNT} words within ${MAX_DAYS_TO_INTRODUCE_PRIORITY} days`, () => {
        for (const r of runs) {
          expect(r.priorityIntroducedDay).not.toBeNull()
          expect(r.priorityIntroducedDay!).toBeLessThanOrEqual(MAX_DAYS_TO_INTRODUCE_PRIORITY)
        }
      })

      it(`introduces all ${DECK_SIZE} words within ${MAX_DAYS_TO_INTRODUCE_ALL} days`, () => {
        for (const r of runs) {
          expect(r.allIntroducedDay).not.toBeNull()
          expect(r.allIntroducedDay!).toBeLessThanOrEqual(MAX_DAYS_TO_INTRODUCE_ALL)
        }
      })
    })
  }
})
