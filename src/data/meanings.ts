import type { PartOfSpeech, Word } from './word'

export interface CardMeaning {
  definition: string
  example: string
  pos: PartOfSpeech
}

/**
 * Every meaning a card shows, primary first, each with its part of speech.
 * A sense without its own `pos` shares the word's.
 */
export function cardMeanings(word: Word): CardMeaning[] {
  return [
    { definition: word.definition, example: word.example, pos: word.pos },
    ...(word.senses ?? []).map((s) => ({ definition: s.definition, example: s.example, pos: s.pos ?? word.pos })),
  ]
}

/**
 * Whether the card should label each meaning with its part of speech: only
 * when the meanings don't all share one. "principal" (noun, then adjective)
 * gets labels; "pitch" (four nouns) doesn't, because the front already says
 * "noun". Labelling every meaning, not just the odd one out, is what shows
 * the student that one spelling can be two kinds of word.
 */
export function labelsPartsOfSpeech(meanings: readonly CardMeaning[]): boolean {
  return meanings.some((m) => m.pos !== meanings[0].pos)
}
