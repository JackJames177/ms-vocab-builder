import type { WordId } from '../srs/types'

export type PartOfSpeech = 'noun' | 'verb' | 'adjective' | 'adverb'

/**
 * Priority tier. New words are introduced tier 1 first, then 2, then 3.
 *
 * 1 Core and 2 Stretch come from the parent's list, which centres on word
 * parts and on choosing the most precise word, and has a deadline next fall.
 * 3 School is cross-subject academic vocabulary for 7th and 8th grade.
 */
export type Tier = 1 | 2 | 3

export const TIERS: readonly Tier[] = [1, 2, 3]

export const TIER_LABELS: Record<Tier, string> = { 1: 'Core', 2: 'Stretch', 3: 'School' }

/**
 * A word taught through its Latin or Greek root. Words sharing a `key` form a
 * family; the card shows the word's parts and the family members already met,
 * so a root learned on one word is put to work on the next.
 */
export interface Root {
  /** The root as the family shares it, e.g. "spect". Same key, same family. */
  key: string
  /** What the root means, e.g. "look". */
  meaning: string
  /** This word broken into parts, as shown on the card: "re (back) + spect (look)". */
  parts: string
}

/**
 * Membership in a set of words that sit close in meaning (perilous /
 * precarious / hazardous), where the skill is picking the most precise one.
 * The card lists the whole set with each word's nuance.
 */
export interface PrecisionSet {
  /** Set name, shared by every member, e.g. "danger". */
  name: string
  /** How this word differs from the others in the set, in a few plain words. */
  nuance: string
}

/**
 * An additional meaning of a word, beyond its primary definition.
 *
 * Same shape as a word's primary `definition`/`example`. Present only on words
 * with a common second meaning a middle schooler will actually meet (draft,
 * present, object, content, conduct) — understanding multiple meanings is a
 * middle school reading standard in its own right.
 */
export interface Sense {
  /** Optional part of speech, when this sense differs from the word's primary. */
  pos?: PartOfSpeech
  definition: string
  example: string
}

export interface Word {
  /** Same as `word`. Kept explicit so progress records read clearly. */
  id: WordId
  word: string
  pos: PartOfSpeech
  /**
   * A phrase, lowercase, no trailing period — reads as "infer: to figure…".
   * Plain words, about 12 or fewer, never harder than the word itself.
   */
  definition: string
  /**
   * A sentence, about 140 characters or fewer, set somewhere a kid knows
   * (school, sports, friends, family, pets, games, nature), with one clear
   * context clue that makes the meaning guessable.
   */
  example: string
  /**
   * A second example, set somewhere different from `example` (if one is at
   * school, this one is at a game, say). The card shows `example`; the
   * fill-in-the-blank mode blanks the word out of this one, so getting it right
   * means knowing the word, not remembering a sentence. Uses exactly one form
   * of the word (see `findBlank`).
   */
  example2: string
  synonyms: string[]
  /**
   * Opposites, where a clear one exists. Optional. Contrast is one of the main
   * ways kids anchor a new word's meaning.
   */
  antonyms?: string[]
  /**
   * Additional meanings beyond the primary one above. Optional and absent on
   * most words. The primary meaning is the one to learn; a familiar meaning
   * (a sports "draft") goes here as the anchor, because a card whose front
   * meaning he already knows gets a quick "Got it" and teaches nothing. Scheduling and quiz distractors always use the
   * primary `definition`; these senses are shown on the card so a student
   * learns the word's full range, not just its most common meaning.
   */
  senses?: Sense[]
  /**
   * Words a student could plausibly mistake this one for — similar in spelling
   * or adjacent in meaning, but with a genuinely different definition. Never a
   * member of the word's own precision set: those are taught side by side on
   * the card, not used as wrong answers.
   *
   * Quiz mode draws its three wrong answers from these words' definitions, so
   * a near-synonym here would produce a question with two defensible answers.
   * That constraint is enforced in words.test.ts, not left to judgment.
   */
  confusableWith: WordId[]
  /** Priority tier: 1 Core, 2 Stretch, 3 School. Lower tiers are introduced first. */
  tier: Tier
  /** Present on words taught through their root. */
  root?: Root
  /** Present on words taught as part of a set of near neighbours in meaning. */
  precisionSet?: PrecisionSet
}
