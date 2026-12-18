import type { WordProgress } from '../srs/types'

/** How a card asks about its word. */
export type CardMode = 'flashcard' | 'fill'

/** Successful recalls in a row before a word is reviewed by fill-in. */
export const FILL_IN_FROM_REPS = 2

/**
 * Flashcard or fill-in-the-blank, for one card.
 *
 * Fill-in asks him to produce the word from its meaning and a sentence, which
 * is harder than recognising it on a flashcard. So it is saved for words he
 * has recalled twice in a row (`reps` of 2 or more), which with the
 * scheduler's 1- and 3-day first steps is about four days after meeting one:
 *
 * - A brand-new word is a flashcard: he can't type a word he has never seen.
 * - The first two reviews are flashcards, to settle the meaning first.
 * - A word missed earlier in this same session comes back as a flashcard. He
 *   has just been shown the answer, and the point of the re-show is to
 *   rehearse the meaning, not to re-type what is still on screen in memory.
 * - A missed review resets `reps` to 0 in the scheduler, so the word goes
 *   back to flashcards until he recalls it twice again.
 *
 * Why two and not one: starting at the first recall put fill-in on 3 of 4
 * cards and pushed a busy day past 9 minutes in the load simulation. Starting
 * at two keeps it near half the cards at about 8 to 9 minutes (PLAN.md,
 * Phase 2b).
 *
 * Shared by the session screen and the load simulation, so the simulation
 * models exactly the cards the app serves.
 */
export function cardMode(
  progress: WordProgress | null | undefined,
  opts: { fillInBlank: boolean; missedThisSession: boolean },
): CardMode {
  if (!opts.fillInBlank || opts.missedThisSession) return 'flashcard'
  if (!progress || progress.reps < FILL_IN_FROM_REPS) return 'flashcard'
  return 'fill'
}
