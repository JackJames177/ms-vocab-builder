import { useMemo, useState } from 'react'
import { TabBar, type Tab } from './components/TabBar'
import { ProgressRing } from './components/ProgressRing'
import { Screen } from './components/Screen'
import { SessionScreen } from './components/SessionScreen'
import { BrowseScreen } from './components/BrowseScreen'
import { StatsScreen } from './components/StatsScreen'
import { SettingsScreen } from './components/SettingsScreen'
import { useStore } from './hooks/useStore'
import { summarize } from './srs/store'
import { buildQueue, extraNewWords, overflowReviews, practicePool } from './srs/queue'
import { advance, startSession, type SessionState } from './srs/session'
import { INTRODUCTION_IDS, WORD_IDS } from './data/words'
import type { Grade } from './srs/types'

// "Learn more" introduces this many extra words past the daily cap; "Practice"
// draws at most this many words to keep a drill session bounded. All three are
// half the SAT app's sizes: shorter bursts for an 11–14-year-old.
const EXTRA_NEW_BATCH = 5
const PRACTICE_CAP = 15
// Continuing past the budget stays bounded too — otherwise "keep going" just
// re-creates the overwhelming session the budget exists to prevent.
const OVERFLOW_BATCH = 10

export default function App() {
  const [tab, setTab] = useState<Tab>('today')
  const [session, setSession] = useState<SessionState | null>(null)
  // A practice session runs the same card UI but its grades are never written
  // to the store, so it can't disturb the spaced-repetition schedule.
  const [isPractice, setIsPractice] = useState(false)
  const { data, today, review, updateSettings, resetProgress, replaceData, saveError } =
    useStore()

  const summary = useMemo(() => summarize(data, WORD_IDS, today), [data, today])
  const remaining = summary.dueCount + summary.newAvailable
  const dayTotal = remaining + summary.reviewedToday

  // Pools for the "Keep studying" panel, shown once the daily goal is met.
  const extraNewIds = useMemo(
    () => extraNewWords(INTRODUCTION_IDS, data.progress, EXTRA_NEW_BATCH),
    [data.progress],
  )
  const practiceIds = useMemo(
    () => practicePool(INTRODUCTION_IDS, data.progress, PRACTICE_CAP),
    [data.progress],
  )
  const overflowIds = useMemo(
    () =>
      overflowReviews(
        INTRODUCTION_IDS,
        data.progress,
        data.sessions,
        data.settings,
        today,
        OVERFLOW_BATCH,
      ),
    [data.progress, data.sessions, data.settings, today],
  )

  const beginSession = (order: string[], practice: boolean) => {
    if (order.length === 0) return
    setIsPractice(practice)
    setSession(startSession(order))
  }

  const startSessionNow = () => {
    const queue = buildQueue({
      // Introduction order (tier-first, shuffled within tier) so new words
      // aren't dealt out in alphabetical clusters. summarize() above uses the
      // canonical WORD_IDS — order doesn't matter for counting.
      wordIds: INTRODUCTION_IDS,
      progress: data.progress,
      sessions: data.sessions,
      settings: data.settings,
      today,
    })
    beginSession(queue.order, false)
  }

  const exitSession = () => {
    setSession(null)
    setIsPractice(false)
  }

  const handleGrade = (grade: Grade) => {
    if (session === null) return
    const wordId = session.queue[0]
    // Practice grades stay in the session only — no write, no reschedule.
    if (!isPractice && wordId !== undefined) review(wordId, grade)
    setSession(advance(session, grade))
  }

  // The session takes over the whole screen — no tab bar while studying.
  if (session !== null) {
    return (
      <div className="app">
        <SessionScreen
          session={session}
          progress={data.progress}
          settings={data.settings}
          today={today}
          practice={isPractice}
          onGrade={handleGrade}
          onExit={exitSession}
        />
      </div>
    )
  }

  return (
    <div className="app">
      {saveError && (
        <p className="banner banner--warn" role="alert">
          Progress can’t be saved: {saveError}
        </p>
      )}

      {tab === 'today' && (
        <Screen title="Today">
          <div className="today">
            <ProgressRing
              value={remaining}
              label={remaining === 1 ? 'card' : 'cards'}
              fraction={dayTotal > 0 ? summary.reviewedToday / dayTotal : 0}
              srLabel={`${remaining} cards left today, ${summary.reviewedToday} done`}
            />
            <p className="today__caption">
              {remaining === 0 && summary.reviewedToday > 0
                ? `Done for today — ${summary.reviewedToday} reviewed.`
                : remaining === 0
                  ? 'Nothing due right now. Come back tomorrow.'
                  : `${summary.dueCount} due, ${summary.newAvailable} new`}
            </p>
            {/* Deferred cards are not lost — saying so avoids the impression
                that the budget quietly threw work away. */}
            {summary.deferred > 0 && (
              <p className="today__deferred">
                {summary.deferred} more due — held for tomorrow to keep today manageable.
              </p>
            )}
            {remaining > 0 ? (
              <button className="btn btn--primary" onClick={startSessionNow}>
                Start session
              </button>
            ) : (
              <section className="keepgoing">
                <p className="keepgoing__title">Keep studying</p>
                {/* Deferred reviews come first: finishing words you've already
                    invested in beats starting new ones. */}
                {overflowIds.length > 0 && (
                  <button
                    className="btn btn--primary"
                    onClick={() => beginSession(overflowIds, false)}
                  >
                    Continue — {overflowIds.length} more due
                  </button>
                )}
                <button
                  className={overflowIds.length > 0 ? 'btn btn--ghost' : 'btn btn--primary'}
                  disabled={extraNewIds.length === 0}
                  onClick={() => beginSession(extraNewIds, false)}
                >
                  {extraNewIds.length === 0
                    ? 'No new words left'
                    : `Learn ${extraNewIds.length} more word${extraNewIds.length === 1 ? '' : 's'}`}
                </button>
                <button
                  className="btn btn--ghost"
                  disabled={practiceIds.length === 0}
                  onClick={() => beginSession(practiceIds, true)}
                >
                  {practiceIds.length === 0
                    ? 'Nothing to practice yet'
                    : `Practice ${practiceIds.length} word${practiceIds.length === 1 ? '' : 's'}`}
                </button>
                <p className="keepgoing__note">
                  Practice reinforces words without changing your schedule.
                </p>
              </section>
            )}
            <dl className="stat-row">
              <div className="stat">
                <dt>Streak</dt>
                <dd>{summary.streak}</dd>
              </div>
              <div className="stat">
                <dt>Learning</dt>
                <dd>{summary.learning}</dd>
              </div>
              <div className="stat">
                <dt>Mastered</dt>
                <dd>{summary.mastered}</dd>
              </div>
            </dl>
          </div>
        </Screen>
      )}

      {tab === 'browse' && (
        <Screen title="Browse">
          <BrowseScreen progress={data.progress} />
        </Screen>
      )}

      {tab === 'stats' && (
        <Screen title="Stats">
          <StatsScreen data={data} summary={summary} today={today} />
        </Screen>
      )}

      {tab === 'settings' && (
        <Screen title="Settings">
          <SettingsScreen
            data={data}
            settings={data.settings}
            onChange={updateSettings}
            onReset={resetProgress}
            onImport={replaceData}
          />
        </Screen>
      )}

      <TabBar active={tab} onChange={setTab} />
    </div>
  )
}
