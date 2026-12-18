/**
 * Readability scoring for word content, used only by the deck validator.
 *
 * Flesch-Kincaid grade level estimates the US school grade a text is written
 * for, from average sentence length and average syllables per word. It is
 * noisy on one-line text, so it is a gate that catches clearly-too-hard
 * entries, not a substitute for a human read.
 */

/**
 * Heuristic English syllable count.
 *
 * Counts vowel groups after stripping a silent final -e / -es / -ed. Off by
 * one on some words ("canceled", "heaviest"), which averages out across a
 * sentence; exactness isn't the point, catching long-word-heavy text is.
 */
export function countSyllables(word: string): number {
  let w = word.toLowerCase().replace(/[^a-z]/g, '')
  if (w.length === 0) return 0
  if (w.length <= 3) return 1
  w = w.replace(/(?:[^laeiouy]es|[^laeiouy]ed|[^laeiouy]e)$/, '')
  w = w.replace(/^y/, '')
  const groups = w.match(/[aeiouy]{1,2}/g)
  return Math.max(1, groups?.length ?? 0)
}

function words(text: string): string[] {
  return text.split(/[^A-Za-z'’-]+/).filter((t) => /[A-Za-z]/.test(t))
}

/**
 * Flesch-Kincaid grade level of `text`.
 *
 * `exclude` drops tokens for which it returns true before scoring. The
 * validator uses it to leave the headword out of its own example sentence:
 * the word being taught is *supposed* to be hard, and a four-syllable
 * headword shouldn't fail an otherwise simple sentence.
 *
 * A text with no terminal punctuation (a definition phrase) counts as one
 * sentence.
 */
export function fleschKincaidGrade(
  text: string,
  exclude: (token: string) => boolean = () => false,
): number {
  const sentences = Math.max(1, (text.match(/[.!?]+(?=\s|$)/g) ?? []).length)
  const tokens = words(text).filter((t) => !exclude(t))
  if (tokens.length === 0) return 0
  const syllables = tokens.reduce((n, t) => n + countSyllables(t), 0)
  return 0.39 * (tokens.length / sentences) + 11.8 * (syllables / tokens.length) - 15.59
}
