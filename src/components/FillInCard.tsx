import { useState, type FormEvent } from 'react'
import type { Blank } from '../data/blank'
import { checkFill, closeSetMates, deckFormIndex, retryHint, type FillResult } from '../data/fill'
import type { Word } from '../data/word'
import { PRECISION_SETS, WORDS } from '../data/words'
import { FILL_RIGHT_GRADE, FILL_SLIP_GRADE, FILL_WRONG_BUTTONS } from '../lib/grades'
import type { DayKey } from '../srs/day'
import { schedule } from '../srs/scheduler'
import { formatInterval } from '../srs/session'
import type { Grade, Settings, WordProgress } from '../srs/types'
import { CardBack } from './CardBack'

/** Every form of every deck word, so a typed answer can be recognised as a different word. */
const DECK_FORMS = deckFormIndex(WORDS.map((w) => w.word))
const BY_HEADWORD = new Map(WORDS.map((w) => [w.word, w]))

interface Props {
  word: Word
  blank: Blank
  progress: Record<string, WordProgress>
  settings: Settings
  today: DayKey
  practice: boolean
  onGrade: (grade: Grade) => void
  /** Says a word aloud, or null when the device has no on-device voice. */
  speak: ((text: string) => void) | null
}

/** An answer that earned another try: a synonym, or a close word from the card's set. */
interface Retry {
  typed: string
  outcome: 'synonym' | 'neighbor'
}

/** What happened when he checked, or gave up. `typed` is empty after "Show me". */
interface Answered {
  result: FillResult
  typed: string
}

/**
 * A review by typing: the word's second example sentence with the word
 * blanked out, and its definition as the clue. He types the word and the app
 * grades it (see data/fill.ts for what counts). Once answered, the card shows
 * the same back as a flashcard.
 *
 * Renders both the card and the button row under it, since the buttons
 * depend on how the answer went.
 */
export function FillInCard({ word, blank, progress, settings, today, practice, onGrade, speak }: Props) {
  const [typed, setTyped] = useState('')
  const [retry, setRetry] = useState<Retry | null>(null)
  const [answered, setAnswered] = useState<Answered | null>(null)

  const check = (e: FormEvent) => {
    e.preventDefault()
    const set = word.precisionSet ? (PRECISION_SETS.get(word.precisionSet.name) ?? []) : []
    const result = checkFill(typed, word, blank, DECK_FORMS, closeSetMates(word, set))
    if (result === null) return
    if (result.outcome === 'synonym' || result.outcome === 'neighbor') {
      // Fits the meaning, so not a miss: say so, give the first letter, and
      // let him try again. The hint comes only after he has shown he knows
      // the meaning, so his first try is never cued.
      setRetry({ typed: typed.trim(), outcome: result.outcome })
      setTyped('')
      return
    }
    setAnswered({ result, typed: typed.trim() })
  }

  const giveUp = () => setAnswered({ result: { outcome: 'wrong', expected: blank.answer }, typed: '' })

  const outcome = answered?.result.outcome
  const right = outcome === 'correct' || outcome === 'close'
  const interval = (grade: Grade) =>
    formatInterval(schedule(progress[word.id] ?? null, grade, today, settings).intervalDays)

  return (
    <>
      <div className="card-wrap">
        <div className="card card--fill">
          <p className="card__label fill__label">Fill in the blank</p>
          <p className="fill__sentence">
            {blank.before}
            {answered ? (
              <strong className={`fill__blank fill__blank--${right ? 'right' : 'wrong'}`}>
                {blank.answer}
              </strong>
            ) : (
              <span className="fill__blank" aria-label="blank" />
            )}
            {blank.after}
          </p>

          {answered === null ? (
            <>
              <p className="fill__clue">
                <span className="card__label">Clue</span>
                {word.definition}
              </p>
              <form className="fill__form" onSubmit={check}>
                <input
                  className="fill__input"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  aria-label="Type the missing word"
                  placeholder="Type the word"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  enterKeyHint="done"
                  autoFocus
                />
                <button type="submit" className="btn btn--primary fill__check" disabled={typed.trim() === ''}>
                  Check
                </button>
              </form>
              {retry && (
                <p className="fill__note" role="status">
                  {retry.outcome === 'neighbor'
                    ? `“${retry.typed}” is close, but a more precise word fits here.`
                    : `“${retry.typed}” fits the meaning, but it’s not the word we’re looking for.`}{' '}
                  Hint: it starts with “{retryHint(blank.answer, retry.typed)}”.
                </p>
              )}
            </>
          ) : (
            <>
              <FillVerdict answered={answered} />
              <CardBack word={word} progress={progress} />
            </>
          )}
        </div>
        {/* Hearing the word before answering would give it away. */}
        {answered && speak && (
          <button
            className="card__speak"
            onClick={() => speak(word.word)}
            aria-label={`Hear how to say ${word.word}`}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M11 5 6 9H3v6h3l5 4V5z" />
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              <path d="M18.5 5.5a9 9 0 0 1 0 13" />
            </svg>
          </button>
        )}
      </div>

      <div className={`grades grades--${answered === null || right ? 'one' : 'two'}`}>
        {answered === null ? (
          <button className="btn btn--ghost" onClick={giveUp}>
            Show me the word
          </button>
        ) : right ? (
          <GradeButton
            grade={outcome === 'correct' ? FILL_RIGHT_GRADE : FILL_SLIP_GRADE}
            label="Next"
            tone="good"
            interval={practice ? null : interval}
            onGrade={onGrade}
          />
        ) : (
          FILL_WRONG_BUTTONS.map(({ grade, label, tone }) => (
            <GradeButton
              key={grade}
              grade={grade}
              label={label}
              tone={tone}
              interval={practice ? null : interval}
              onGrade={onGrade}
            />
          ))
        )}
      </div>
    </>
  )
}

function FillVerdict({ answered }: { answered: Answered }) {
  const { result, typed } = answered
  const other = result.otherWord ? BY_HEADWORD.get(result.otherWord) : undefined

  if (result.outcome === 'correct') {
    return (
      <p className="fill__verdict fill__verdict--right" role="status">
        Right!
      </p>
    )
  }
  if (result.outcome === 'close') {
    return (
      <p className="fill__verdict fill__verdict--right" role="status">
        Right! Check the spelling: you wrote “{typed}”.
      </p>
    )
  }
  return (
    <div className="fill__verdict fill__verdict--wrong" role="status">
      <p>
        The word is <b>{result.expected}</b>.
      </p>
      {other ? (
        <p className="fill__other">
          You wrote <b>{typed}</b>, a different word: it means {other.definition}.
        </p>
      ) : (
        typed && <p className="fill__other">You wrote “{typed}”.</p>
      )}
    </div>
  )
}

function GradeButton({
  grade,
  label,
  tone,
  interval,
  onGrade,
}: {
  grade: Grade
  label: string
  tone: string
  interval: ((grade: Grade) => string) | null
  onGrade: (grade: Grade) => void
}) {
  return (
    <button className={`grade grade--${tone}`} onClick={() => onGrade(grade)}>
      <span className="grade__label">{label}</span>
      {/* Intervals only mean something for a real review. */}
      {interval && <span className="grade__interval">{interval(grade)}</span>}
    </button>
  )
}
