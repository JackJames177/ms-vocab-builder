import { useCallback, useEffect, useState } from 'react'
import { dayKey } from '../srs/day'
import { applyReview, emptyStore, load, save, type StoreData } from '../srs/store'
import type { Grade, Settings, WordId } from '../srs/types'

/**
 * Loads progress from localStorage, exposes a review action, and writes back
 * on every change.
 */
export function useStore() {
  const [data, setData] = useState<StoreData>(() => load(window.localStorage))
  const [saveError, setSaveError] = useState<string | null>(null)
  const [now, setNow] = useState(() => new Date())

  // The app can sit open across the 4am rollover — on a phone that's just an
  // unlocked screen overnight. Without this tick, the due queue and streak
  // would still be showing yesterday.
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])

  // Also runs on mount, which writes the loaded store straight back. That is a
  // deliberate early check that storage is writable at all — better to surface
  // Safari private browsing now than after a session's work is lost.
  useEffect(() => {
    const result = save(window.localStorage, data)
    setSaveError(result.ok ? null : result.reason)
  }, [data])

  const review = useCallback((wordId: WordId, grade: Grade) => {
    setData((prev) =>
      applyReview(prev, wordId, grade, dayKey(new Date(), prev.settings.dayCutoffHour)),
    )
  }, [])

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }))
  }, [])

  const resetProgress = useCallback(() => setData(emptyStore()), [])

  // Replaces the whole store — used only by a validated import.
  const replaceData = useCallback((next: StoreData) => setData(next), [])

  return {
    data,
    today: dayKey(now, data.settings.dayCutoffHour),
    review,
    updateSettings,
    resetProgress,
    replaceData,
    saveError,
  }
}
