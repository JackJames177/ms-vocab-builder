import { useState } from 'react'
import { WORDS_BY_ID } from '../data/words'
import { findBlank } from '../data/blank'
import { cardMode } from '../lib/cardMode'
import { schedule } from '../srs/scheduler'
import {
  completed,
  currentWord,
  formatInterval,
  isFinished,
  type SessionState,
} from '../srs/session'
import type { DayKey } from '../srs/day'
import type { Grade, Settings, WordProgress } from '../srs/types'
import { GRADE_BUTTONS } from '../lib/grades'
import { useSpeech } from '../hooks/useSpeech'
import { CardBack } from './CardBack'
import { FillInCard } from './FillInCard'

interface Props {
  session: SessionState
  progress: Record<string, WordProgress>
  settings: Settings
  today: DayKey
  onGrade: (grade: Grade) => void
  onExit: () => void
  /**
   * Practice mode: the caller does not persist grades. The card hides the
   * next-interval labels (they'd be meaningless) and shows a "not saved"
   * badge so it's never mistaken for a real, scheduled review.
   */
  practice?: boolean
}

export function SessionScreen({
  session,
  progress,
  settings,
  today,
  onGrade,
  onExit,
  practice = false,
}: Props) {
  const [revealed, setRevealed] = useState(false)
  // Words graded "Missed it" in this session. Their re-show is a flashcard
  // (see lib/cardMode.ts).
  const [missed, setMissed] = useState<ReadonlySet<string>>(() => new Set())
  const { speak } = useSpeech()
  const wordId = currentWord(session)

  if (isFinished(session) || wordId === null) {
    return <SessionSummary session={session} onExit={onExit} practice={practice} />
  }

  const word = WORDS_BY_ID.get(wordId)
  if (word === undefined) {
    // A stored id with no matching entry means the deck shrank under a save.
    // Skipping is better than a blank card.
    return <SessionSummary session={session} onExit={onExit} practice={practice} />
  }

  const blank = findBlank(word.example2, word.word)
  const mode =
    blank === null
      ? 'flashcard'
      : cardMode(progress[wordId], { fillInBlank: settings.fillInBlank, missedThisSession: missed.has(wordId) })

  const handleGrade = (grade: Grade) => {
    setRevealed(false)
    if (grade === 'again') setMissed((m) => new Set(m).add(wordId))
    onGrade(grade)
  }

  const done = completed(session)

  return (
    <div className="session">
      <header className="session__bar">
        <button className="session__close" onClick={onExit} aria-label="End session">
          ✕
        </button>
        <div
          className="session__progress"
          role="progressbar"
          aria-valuenow={done}
          aria-valuemin={0}
          aria-valuemax={session.total}
        >
          <div
            className="session__progress-fill"
            style={{ width: `${(done / session.total) * 100}%` }}
          />
        </div>
        <span className="session__count">
          {done}/{session.total}
        </span>
      </header>

      {practice && (
        <p className="session__practice">Practice — progress won’t be saved</p>
      )}

      {mode === 'fill' && blank !== null ? (
        <FillInCard
          // A fresh card per review, so the typed answer never carries over.
          key={`${wordId}:${session.reviewed}`}
          word={word}
          blank={blank}
          progress={progress}
          settings={settings}
          today={today}
          practice={practice}
          onGrade={handleGrade}
          speak={speak}
        />
      ) : (
        <>
          <div className="card-wrap">
            {/* The whole card is the reveal target — a thumb lands anywhere on it. */}
            <button
              className="card"
              onClick={() => setRevealed(true)}
              disabled={revealed}
              aria-label={revealed ? undefined : `Reveal the meaning of ${word.word}`}
            >
              <div className="card__front">
                <h2 className="card__word">{word.word}</h2>
                <p className="card__pos">{word.pos}</p>
              </div>

              {revealed ? (
                <CardBack word={word} progress={progress} />
              ) : (
                <p className="card__hint">Tap to reveal</p>
              )}
            </button>
            {/* A sibling of the card, not a child: a button can't contain a button,
                and hearing the word must not reveal the answer. Hidden when the
                device has no on-device voice (see lib/speech.ts). */}
            {speak && (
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

          <div className="grades">
            {revealed ? (
              GRADE_BUTTONS.map(({ grade, label, tone }) => (
                <button
                  key={grade}
                  className={`grade grade--${tone}`}
                  onClick={() => handleGrade(grade)}
                >
                  <span className="grade__label">{label}</span>
                  {/* Intervals only mean something for a real review; a practice
                      grade changes nothing, so the label would be a lie. */}
                  {!practice && (
                    <span className="grade__interval">
                      {formatInterval(
                        schedule(progress[wordId] ?? null, grade, today, settings).intervalDays,
                      )}
                    </span>
                  )}
                </button>
              ))
            ) : (
              <button className="btn btn--primary" onClick={() => setRevealed(true)}>
                Show answer
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function SessionSummary({
  session,
  onExit,
  practice,
}: {
  session: SessionState
  onExit: () => void
  practice: boolean
}) {
  const accuracy =
    session.reviewed > 0 ? Math.round((session.correct / session.reviewed) * 100) : 0

  return (
    <div className="session session--done">
      <div className="summary">
        <p className="summary__mark">✓</p>
        <h2>{practice ? 'Practice complete' : 'Session complete'}</h2>
        <p className="summary__detail">
          {session.total} {session.total === 1 ? 'word' : 'words'} · {session.reviewed}{' '}
          reviews · {accuracy}% recalled
        </p>
        {practice && <p className="summary__note">Practice runs don’t change your schedule.</p>}
        <button className="btn btn--primary" onClick={onExit}>
          Done
        </button>
      </div>
    </div>
  )
}
