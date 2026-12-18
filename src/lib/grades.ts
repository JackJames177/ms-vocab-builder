import type { Grade } from '../srs/types'

export interface GradeButton {
  grade: Grade
  label: string
  /** CSS modifier for the button colour. */
  tone: 'again' | 'hard' | 'good' | 'easy'
}

/**
 * The three buttons a student taps after revealing a card, and the engine
 * grade each one means.
 *
 * The engine keeps all four SM-2 grades; this app simply never sends `hard`.
 * "Hard" is the hedge button: at 12 it tends to get tapped for "not sure",
 * and every tap lowers the word's ease, which quietly adds reviews. In the
 * kickoff simulation, dropping it brought the full 300-word deck in about
 * two months sooner at the same 20-card budget, and three choices are faster
 * to decide between. The tradeoff: a half-known word marked "Got it" comes
 * back a little later than ideal — the kid test checks for that.
 *
 * Mapping a study outcome onto a Grade is the caller's job (see types.ts),
 * which is what lets this change without touching the scheduler.
 */
export const GRADE_BUTTONS: readonly GradeButton[] = [
  { grade: 'again', label: 'Missed it', tone: 'again' },
  { grade: 'good', label: 'Got it', tone: 'good' },
  { grade: 'easy', label: 'Easy', tone: 'easy' },
]

/**
 * What a fill-in-the-blank card sends the scheduler.
 *
 * A right answer is graded by the app, not by the student, and counts as
 * Easy. Typing a word from its meaning and a sentence is stronger evidence
 * than tapping "Got it" on a flashcard, so the interval grows faster. This is
 * also what keeps the daily load in bounds. In the load simulation, a right
 * fill-in graded as Got it never got all 400 words introduced within a year
 * on weekdays; graded as Easy, it beat flashcards alone (PLAN.md, Phase 2b).
 *
 * A right answer with a small spelling slip counts as Got it: he knew the
 * word, but not quite how to write it.
 */
export const FILL_RIGHT_GRADE: Grade = 'easy'
export const FILL_SLIP_GRADE: Grade = 'good'

/**
 * After a wrong fill-in the card shows the answer, and he chooses. Typing the
 * word is harder than recognising it, so a miss here doesn't always mean he
 * forgot it:
 * - "Missed it": he didn't know it. Again, as on a flashcard: the word resets
 *   and comes back in this session.
 * - "I knew what it meant": he recognised it but couldn't produce it. Hard:
 *   a small step forward, no reset.
 *
 * This is the only place the app sends Hard. The flashcard leaves it out
 * because it gets tapped for "not sure"; here it can only follow a wrong
 * answer, so the worst it can do is grade a forgotten word Hard, which still
 * brings the word back soon. The load simulation checks the other extreme,
 * a student who always taps "Missed it".
 */
export const FILL_WRONG_BUTTONS: readonly GradeButton[] = [
  { grade: 'again', label: 'Missed it', tone: 'again' },
  { grade: 'hard', label: 'I knew what it meant', tone: 'hard' },
]
