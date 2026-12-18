import { PRECISION_SETS, ROOT_FAMILIES } from '../data/words'
import type { Word } from '../data/word'
import type { WordProgress } from '../srs/types'

/**
 * The root and precision-set lines on the back of a card.
 *
 * Root: the word's parts, plus the family members already met, so a root
 * learned on one word is put to work on the next ("ad (toward) + vers (turn)
 * / Same root as adversity"). Unmet family members are left out: a list of
 * strange words teaches nothing.
 *
 * Precision set: every member with its nuance, this word first, because the
 * skill is choosing between them.
 */
export function CardExtras({
  word,
  progress,
}: {
  word: Word
  progress: Record<string, WordProgress>
}) {
  const known = word.root
    ? (ROOT_FAMILIES.get(word.root.key) ?? []).filter((w) => w.id !== word.id && progress[w.id])
    : []
  const set = word.precisionSet
    ? [word, ...(PRECISION_SETS.get(word.precisionSet.name) ?? []).filter((w) => w.id !== word.id)]
    : []

  if (!word.root && set.length === 0) return null
  return (
    <div className="card__extras">
      {word.root && (
        <p className="card__root">
          <span className="card__label">Word parts</span>
          {word.root.parts}
          {known.length > 0 && (
            <span className="card__family">
              Same root as {known.map((w) => w.word).join(', ')}
            </span>
          )}
        </p>
      )}
      {set.length > 1 && (
        <div className="card__set">
          <span className="card__label">Which fits best?</span>
          <ul>
            {set.map((w) => (
              <li key={w.id} className={w.id === word.id ? 'is-current' : undefined}>
                <b>{w.word}</b> {w.precisionSet!.nuance}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
