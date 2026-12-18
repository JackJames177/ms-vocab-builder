import { useMemo, useState } from 'react'
import { WORDS } from '../data/words'
import { TIER_LABELS } from '../data/word'
import { isMature } from '../srs/scheduler'
import type { WordProgress } from '../srs/types'

type Filter = 'all' | 'new' | 'learning' | 'mastered'

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'new', label: 'New' },
  { id: 'learning', label: 'Learning' },
  { id: 'mastered', label: 'Mastered' },
]

function statusOf(p: WordProgress | undefined): Filter {
  if (p === undefined) return 'new'
  return isMature(p) ? 'mastered' : 'learning'
}

export function BrowseScreen({ progress }: { progress: Record<string, WordProgress> }) {
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    return WORDS.filter((w) => {
      if (filter !== 'all' && statusOf(progress[w.id]) !== filter) return false
      if (q === '') return true
      // Searching definitions too, so a half-remembered meaning finds the word.
      return (
        w.word.includes(q) ||
        w.definition.includes(q) ||
        w.synonyms.some((s) => s.includes(q)) ||
        (w.antonyms ?? []).some((a) => a.includes(q))
      )
    })
  }, [query, filter, progress])

  return (
    <>
      <input
        className="search"
        type="search"
        inputMode="search"
        placeholder="Search words or meanings"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search the deck"
      />

      <div className="chips" role="group" aria-label="Filter by status">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            className="chip"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <p className="browse__count">
        {matches.length} of {WORDS.length} words
      </p>

      {matches.length === 0 ? (
        <div className="placeholder">
          <h2>No matches</h2>
          <p>Try a different search or filter.</p>
        </div>
      ) : (
        <ul className="wordlist">
          {matches.map((w) => {
            const status = statusOf(progress[w.id])
            return (
              <li key={w.id} className="wordlist__item">
                <div className="wordlist__head">
                  <span className="wordlist__word">{w.word}</span>
                  <span className="wordlist__pos">{w.pos}</span>
                  {w.senses && w.senses.length > 0 && (
                    <span className="senses-tag">+{w.senses.length} meaning{w.senses.length > 1 ? 's' : ''}</span>
                  )}
                  <span className={`pill pill--${status}`}>
                    {status === 'new' ? TIER_LABELS[w.tier] : status}
                  </span>
                </div>
                <p className="wordlist__def">{w.definition}</p>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
