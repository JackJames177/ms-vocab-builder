import { useState } from 'react'
import { downloadText, pickTextFile } from '../lib/download'
import { exportFilename, parseImport, serialize, type ImportSummary } from '../srs/transfer'
import type { StoreData } from '../srs/store'
import type { Settings } from '../srs/types'

// Sized around the defaults (20 cards, 5 new). Re-run `npm run sim` before
// changing a default; these choices only bound what can be picked.
const NEW_PER_DAY_CHOICES = [3, 5, 7, 10]
const MAX_CARDS_CHOICES = [15, 20, 25, 30, 40]

interface Props {
  data: StoreData
  settings: Settings
  onChange: (patch: Partial<Settings>) => void
  onReset: () => void
  onImport: (data: StoreData) => void
}

/** A pending import awaiting the user's confirmation to overwrite. */
interface PendingImport {
  data: StoreData
  summary: ImportSummary
}

export function SettingsScreen({ data, settings, onChange, onReset, onImport }: Props) {
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState<PendingImport | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [flash, setFlash] = useState<string | null>(null)

  const handleExport = () => {
    // A real timestamp is fine here — this is a user action, not the pure store
    // logic that has to stay clock-free for tests.
    const now = new Date().toISOString()
    downloadText(exportFilename(now), serialize(data, now))
    setFlash('Progress exported.')
  }

  const handlePickFile = async () => {
    setImportError(null)
    setFlash(null)
    const text = await pickTextFile()
    if (text === null) return // cancelled or unreadable
    const result = parseImport(text)
    if (!result.ok) {
      setImportError(result.error)
      return
    }
    setPending({ data: result.data, summary: result.summary })
  }

  const confirmImport = () => {
    if (pending === null) return
    onImport(pending.data)
    setPending(null)
    setFlash('Progress imported.')
  }

  return (
    <>
      <section className="panel">
        <h2 className="panel__title">Cards per day</h2>
        <p className="panel__hint">
          The most cards in one day. Words you’re reviewing come first and new
          words fill whatever room is left, so a day never piles up. Raise it to
          get through the deck faster.
        </p>
        <div className="chips">
          {MAX_CARDS_CHOICES.map((n) => (
            <button
              key={n}
              className="chip"
              aria-pressed={settings.maxCardsPerDay === n}
              onClick={() => onChange({ maxCardsPerDay: n })}
            >
              {n}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="panel__title">New words per day</h2>
        <p className="panel__hint">
          The most brand-new words in one day. On busy review days you’ll get
          fewer, so you’re never overloaded.
        </p>
        <div className="chips">
          {NEW_PER_DAY_CHOICES.map((n) => (
            <button
              key={n}
              className="chip"
              aria-pressed={settings.newPerDay === n}
              onClick={() => onChange({ newPerDay: n })}
            >
              {n}
            </button>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2 className="panel__title">Review style</h2>
        <p className="panel__hint">
          Once you’ve gotten a word right twice, its reviews ask you to type it
          into a sentence instead of flipping a card. Typing takes longer, about
          8 or 9 minutes on a busy day instead of 5, but it shows you really know the
          word.
        </p>
        <div className="chips">
          <button
            className="chip"
            aria-pressed={settings.fillInBlank}
            onClick={() => onChange({ fillInBlank: true })}
          >
            Fill in the blank
          </button>
          <button
            className="chip"
            aria-pressed={!settings.fillInBlank}
            onClick={() => onChange({ fillInBlank: false })}
          >
            Flashcards only
          </button>
        </div>
      </section>

      <section className="panel">
        <h2 className="panel__title">Backup</h2>
        <p className="panel__hint">
          Save your progress to a file, or restore it on another device. Importing
          replaces everything currently on this device.
        </p>
        <div className="chips">
          <button className="btn btn--ghost" onClick={handleExport}>
            Export progress
          </button>
          <button className="btn btn--ghost" onClick={handlePickFile}>
            Import progress
          </button>
        </div>
        {flash && <p className="note note--ok">{flash}</p>}
        {importError && <p className="note note--err">{importError}</p>}
      </section>

      <section className="panel">
        <h2 className="panel__title">Reset progress</h2>
        <p className="panel__hint">
          Erases all study history and returns every word to new. This cannot be
          undone.
        </p>
        {confirming ? (
          <div className="chips">
            <button
              className="btn btn--danger"
              onClick={() => {
                onReset()
                setConfirming(false)
              }}
            >
              Erase everything
            </button>
            <button className="btn btn--ghost" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <button className="btn btn--ghost" onClick={() => setConfirming(true)}>
            Reset all progress
          </button>
        )}
      </section>

      <p className="footnote">Progress is stored on this device only.</p>

      {pending && (
        <ImportDialog
          summary={pending.summary}
          onConfirm={confirmImport}
          onCancel={() => setPending(null)}
        />
      )}
    </>
  )
}

function ImportDialog({
  summary,
  onConfirm,
  onCancel,
}: {
  summary: ImportSummary
  onConfirm: () => void
  onCancel: () => void
}) {
  const when = summary.exportedAt ? summary.exportedAt.slice(0, 10) : 'an unknown date'

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Confirm import">
      <div className="modal__card">
        <h2>Replace current progress?</h2>
        <p className="modal__body">
          This file has <strong>{summary.words}</strong> words in progress and{' '}
          <strong>{summary.sessions}</strong> study {summary.sessions === 1 ? 'day' : 'days'},
          exported {when}. Importing overwrites everything currently on this device.
        </p>
        <div className="modal__actions">
          <button className="btn btn--ghost" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn btn--primary" onClick={onConfirm}>
            Import
          </button>
        </div>
      </div>
    </div>
  )
}
