/**
 * Daily-load simulation: a student studying the deck for a school year,
 * driven through the real engine (buildQueue, the session's re-showing of
 * missed words, applyReview) and the real three-button mapping.
 *
 * Exists because the daily budget, the new-word cap, and the grade buttons
 * interact in ways intuition gets wrong — at kickoff, a 5-new-words-a-day
 * setting turned out to deliver about 2.5 a day, because reviews take most of
 * the 20-card budget. Any change to a default re-runs this (it is part of
 * `npm test`), and `npm run sim` prints the report.
 */
import { addDays, type DayKey } from '../srs/day'
import { buildQueue } from '../srs/queue'
import { advance, currentWord, isFinished, startSession } from '../srs/session'
import { applyReview, emptyStore, type StoreData } from '../srs/store'
import { isMature } from '../srs/scheduler'
import { FILL_RIGHT_GRADE, FILL_SLIP_GRADE, FILL_WRONG_BUTTONS, GRADE_BUTTONS } from '../lib/grades'
import { cardMode } from '../lib/cardMode'
import type { Grade, Settings } from '../srs/types'

/** What actually went on in the student's head when the card flipped. */
type Recall = 'missed' | 'shaky' | 'knew' | 'easy'

/**
 * Which of the three buttons a student taps for each recall state. "Shaky"
 * goes to Got it — with no Hard button that is the likeliest tap, and the
 * same assumption the kickoff simulation made. It is the low-load reading:
 * if a student taps Missed it when shaky, reviews rise. The kid test checks
 * how shaky words actually get graded.
 */
const BUTTON_FOR: Record<Recall, number> = { missed: 0, shaky: 1, knew: 1, easy: 2 }

/** Deterministic PRNG (mulberry32), so every run of a scenario is identical. */
function rng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * A deliberately cautious 11–12-year-old: misses 35% of words on first
 * sight and 25% on the first review, settling to 12% once a word has been
 * recalled three times. Errs toward forgetting so the load numbers are, if
 * anything, pessimistic.
 */
function recall(r: () => number, reps: number | null, repeatInSession: boolean): Recall {
  let pMissed: number
  let pShaky: number
  let pEasy: number
  if (repeatInSession) [pMissed, pShaky, pEasy] = [0.2, 0.3, 0]
  else if (reps === null) [pMissed, pShaky, pEasy] = [0.35, 0.15, 0.05]
  else if (reps <= 1) [pMissed, pShaky, pEasy] = [0.25, 0.15, 0.05]
  else if (reps === 2) [pMissed, pShaky, pEasy] = [0.18, 0.15, 0.05]
  else [pMissed, pShaky, pEasy] = [0.12, 0.12, 0.08]
  const x = r()
  if (x < pMissed) return 'missed'
  if (x < pMissed + pShaky) return 'shaky'
  if (x < pMissed + pShaky + pEasy) return 'easy'
  return 'knew'
}

/**
 * How a fill-in card turns out, from the same recall states, using the app's
 * real mapping (lib/grades.ts). Typing the word is harder than recognising
 * it, so this leans pessimistic: a shaky word is typed right only half the
 * time, and even a known word misses 5% of the time (a slip beyond the
 * spelling allowance, or a sentence read the wrong way). One right answer in
 * six has a small spelling slip, which grades Got it instead of Easy.
 *
 * After a wrong answer the student chooses. `choose` taps honestly: "Missed
 * it" for a word he'd forgotten, "I knew what it meant" for one he only
 * couldn't produce. `always-missed` taps "Missed it" every time, the
 * worst case for load.
 */
export type AfterWrongFill = 'choose' | 'always-missed'

const [FILL_MISSED, FILL_KNEW_MEANING] = FILL_WRONG_BUTTONS.map((b) => b.grade)
const SLIP_RATE = 1 / 6

function fillGrade(r: () => number, state: Recall, afterWrong: AfterWrongFill): Grade {
  const right =
    state === 'easy' ||
    (state === 'knew' && r() >= 0.05) ||
    (state === 'shaky' && r() >= 0.5)
  if (right) return r() < SLIP_RATE ? FILL_SLIP_GRADE : FILL_RIGHT_GRADE
  if (afterWrong === 'always-missed' || state === 'missed') return FILL_MISSED
  return FILL_KNEW_MEANING
}

/**
 * Seconds per card, for turning cards into minutes. A flashcard is read,
 * flipped and graded. A fill-in card means reading the sentence and the clue,
 * typing the word on an on-screen keyboard, and reading the result, so it is
 * assumed to take about twice as long. The kid test (Phase 5) checks both.
 */
export const SECONDS_PER_FLASHCARD = 12
export const SECONDS_PER_FILL_IN = 25

export interface Scenario {
  name: string
  deckSize: number
  settings: Settings
  /** Which days of the week (0 = Sunday) the student studies. */
  studyWeekdays: readonly number[]
  days: number
  seed: number
  /**
   * How many words at the front of the introduction order are the priority
   * words (the parent's core and stretch lists). The result reports the day
   * the last of them was introduced.
   */
  priorityCount?: number
  /** How the student grades a wrong fill-in. Defaults to `choose`. */
  afterWrongFill?: AfterWrongFill
}

export interface SimResult {
  /** Cards graded per study day, re-shows of missed words included. */
  cardsPerDay: number[]
  /** 90th-percentile day: what a busy day looks like. */
  busyDay: number
  /** Minutes per study day, from the per-card times above. */
  minutesPerDay: number[]
  /** 90th-percentile day in minutes. */
  busyMinutes: number
  /** Share of all cards that were fill-in. */
  fillShare: number
  maxDay: number
  /** Calendar day (1-based) the last new word was introduced, or null. */
  allIntroducedDay: number | null
  /** Calendar day the last priority word was introduced, or null. */
  priorityIntroducedDay: number | null
  /** Most reviews ever held back by the budget at the start of a day. */
  peakDeferred: number
  /** Longest run of consecutive study days that began with a backlog. */
  longestBacklogRun: number
  /** Words at a 21-day-plus interval at the end of the run. */
  mastered: number
}

const START: DayKey = '2027-01-04' // a Monday

function weekday(key: DayKey): number {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

export function simulate(sc: Scenario): SimResult {
  const r = rng(sc.seed)
  const ids = Array.from({ length: sc.deckSize }, (_, i) => `w${String(i).padStart(4, '0')}`)
  let data: StoreData = { ...emptyStore(), settings: { ...sc.settings } }

  const cardsPerDay: number[] = []
  const minutesPerDay: number[] = []
  let fillCards = 0
  let allCards = 0
  let allIntroducedDay: number | null = null
  let priorityIntroducedDay: number | null = null
  const priority = ids.slice(0, sc.priorityCount ?? 0)
  let peakDeferred = 0
  let longestBacklogRun = 0
  let backlogRun = 0
  let today = START

  for (let d = 1; d <= sc.days; d++, today = addDays(today, 1)) {
    if (sc.studyWeekdays.includes(weekday(today))) {
      const q = buildQueue({
        wordIds: ids,
        progress: data.progress,
        sessions: data.sessions,
        settings: data.settings,
        today,
      })
      peakDeferred = Math.max(peakDeferred, q.deferred)
      backlogRun = q.deferred > 0 ? backlogRun + 1 : 0
      longestBacklogRun = Math.max(longestBacklogRun, backlogRun)

      let session = startSession(q.order)
      const missed = new Set<string>()
      let cards = 0
      let seconds = 0
      while (!isFinished(session)) {
        const id = currentWord(session)!
        const prev = data.progress[id]
        // A word only repeats within a session after a miss, so "missed this
        // session" and "seen this session" are the same set here.
        const mode = cardMode(prev, {
          fillInBlank: data.settings.fillInBlank,
          missedThisSession: missed.has(id),
        })
        const state = recall(r, prev ? prev.reps : null, missed.has(id))
        const grade =
          mode === 'fill'
            ? fillGrade(r, state, sc.afterWrongFill ?? 'choose')
            : GRADE_BUTTONS[BUTTON_FOR[state]].grade
        if (grade === 'again') missed.add(id)
        data = applyReview(data, id, grade, today)
        session = advance(session, grade)
        cards += 1
        seconds += mode === 'fill' ? SECONDS_PER_FILL_IN : SECONDS_PER_FLASHCARD
        if (mode === 'fill') fillCards += 1
      }
      allCards += cards
      cardsPerDay.push(cards)
      minutesPerDay.push(seconds / 60)
    }
    if (priorityIntroducedDay === null && priority.every((id) => data.progress[id])) {
      priorityIntroducedDay = d
    }
    if (allIntroducedDay === null && Object.keys(data.progress).length === sc.deckSize) {
      allIntroducedDay = d
    }
  }

  const sorted = [...cardsPerDay].sort((a, b) => a - b)
  const sortedMinutes = [...minutesPerDay].sort((a, b) => a - b)
  return {
    cardsPerDay,
    busyDay: sorted[Math.floor(sorted.length * 0.9)] ?? 0,
    minutesPerDay,
    busyMinutes: sortedMinutes[Math.floor(sortedMinutes.length * 0.9)] ?? 0,
    fillShare: allCards > 0 ? fillCards / allCards : 0,
    maxDay: sorted[sorted.length - 1] ?? 0,
    allIntroducedDay,
    priorityIntroducedDay,
    peakDeferred,
    longestBacklogRun,
    mastered: Object.values(data.progress).filter(isMature).length,
  }
}
