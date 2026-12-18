import { useMemo } from 'react'
import { cardMeanings, labelsPartsOfSpeech } from '../data/meanings'
import type { Word } from '../data/word'
import type { WordProgress } from '../srs/types'
import { CardExtras } from './CardExtras'

/**
 * Everything a card shows once the answer is out: each meaning with its
 * example, similar and opposite words, word parts, and the precision set.
 * Shared by the flashcard (after "Show answer") and the fill-in card (after
 * "Check"), so both teach the same things.
 */
export function CardBack({ word, progress }: { word: Word; progress: Record<string, WordProgress> }) {
  const meanings = cardMeanings(word)
  const showPos = labelsPartsOfSpeech(meanings)

  return (
    <div className="card__back">
      {meanings.length > 1 ? (
        <ol className="senses">
          {meanings.map((sense, i) => (
            <li key={i} className="senses__item">
              <p className="card__definition">
                <span className="senses__num">{i + 1}</span>
                <span>
                  {showPos && <em className="senses__pos">{sense.pos}</em>}
                  {sense.definition}
                </span>
              </p>
              <Example text={sense.example} word={word.word} />
            </li>
          ))}
        </ol>
      ) : (
        <>
          <p className="card__definition">{word.definition}</p>
          <Example text={word.example} word={word.word} />
        </>
      )}
      <dl className="card__related">
        <div>
          <dt>Similar</dt>
          <dd>{word.synonyms.join(' · ')}</dd>
        </div>
        {word.antonyms && word.antonyms.length > 0 && (
          <div>
            <dt>Opposite</dt>
            <dd>{word.antonyms.join(' · ')}</dd>
          </div>
        )}
      </dl>
      <CardExtras word={word} progress={progress} />
    </div>
  )
}

/**
 * Bolds the target word inside its sentence.
 *
 * Matched on a stem so inflected forms ("abated", "abating") highlight too —
 * seeing the word in its sentence shape is the point of having the sentence.
 */
function Example({ text, word }: { text: string; word: string }) {
  const parts = useMemo(() => {
    const base = word.replace(/[ey]$/, '')
    const stem = base.slice(0, Math.max(4, base.length - 2))
    return text.split(new RegExp(`(\\b${stem}\\w*)`, 'i'))
  }, [text, word])

  return (
    <p className="card__example">
      {parts.map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part))}
    </p>
  )
}
