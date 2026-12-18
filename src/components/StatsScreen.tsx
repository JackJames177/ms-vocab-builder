import { WORDS, WORD_IDS } from '../data/words'
import { longestStreak } from '../srs/streak'
import { forecast, lifetime, type StoreData, type Summary } from '../srs/store'
import type { DayKey } from '../srs/day'

const FORECAST_DAYS = 7
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function weekdayOf(key: DayKey): string {
  const [y, m, d] = key.split('-').map(Number)
  return WEEKDAYS[new Date(y, m - 1, d).getDay()]
}

export function StatsScreen({
  data,
  summary,
  today,
}: {
  data: StoreData
  summary: Summary
  today: DayKey
}) {
  const days = forecast(data, WORD_IDS, today, FORECAST_DAYS)
  const peak = Math.max(1, ...days.map((d) => d.count))
  const totals = lifetime(data)
  const accuracy =
    totals.reviewed > 0 ? Math.round((totals.correct / totals.reviewed) * 100) : 0

  const seen = summary.learning + summary.mastered
  const untouched = WORDS.length - seen

  return (
    <>
      <dl className="stat-row stat-row--wide">
        <div className="stat">
          <dt>Current streak</dt>
          <dd>{summary.streak}</dd>
        </div>
        <div className="stat">
          <dt>Longest</dt>
          <dd>{longestStreak(data.sessions)}</dd>
        </div>
        <div className="stat">
          <dt>Accuracy</dt>
          <dd>{totals.reviewed > 0 ? `${accuracy}%` : '—'}</dd>
        </div>
      </dl>

      <section className="panel">
        <h2 className="panel__title">Deck progress</h2>
        <div className="bar" role="img" aria-label={`${summary.mastered} mastered, ${summary.learning} learning, ${untouched} not started`}>
          <span className="bar__seg bar__seg--mastered" style={{ flexGrow: summary.mastered }} />
          <span className="bar__seg bar__seg--learning" style={{ flexGrow: summary.learning }} />
          <span className="bar__seg bar__seg--new" style={{ flexGrow: untouched }} />
        </div>
        <ul className="legend">
          <li>
            <span className="dot dot--mastered" /> Mastered {summary.mastered}
          </li>
          <li>
            <span className="dot dot--learning" /> Learning {summary.learning}
          </li>
          <li>
            <span className="dot dot--new" /> Not started {untouched}
          </li>
        </ul>
      </section>

      <section className="panel">
        <h2 className="panel__title">Next 7 days</h2>
        {/* Today's column includes anything overdue, so a backlog is visible
            rather than hidden behind a reassuring zero. */}
        <div className="forecast">
          {days.map((d, i) => (
            <div key={d.date} className="forecast__col">
              <span className="forecast__count">{d.count}</span>
              <span
                className="forecast__bar"
                style={{ height: `${Math.max(3, (d.count / peak) * 100)}%` }}
              />
              <span className="forecast__day">{i === 0 ? 'Today' : weekdayOf(d.date)}</span>
            </div>
          ))}
        </div>
      </section>

      <p className="footnote">
        {totals.reviewed} total {totals.reviewed === 1 ? 'review' : 'reviews'} across{' '}
        {data.sessions.length} {data.sessions.length === 1 ? 'day' : 'days'}
      </p>
    </>
  )
}
