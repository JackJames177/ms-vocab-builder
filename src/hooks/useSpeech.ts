import { useCallback, useEffect, useState } from 'react'
import { pickVoice } from '../lib/speech'

function synth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
}

/**
 * Tap-to-hear pronunciation.
 *
 * `speak` is null when the device has no acceptable on-device English voice,
 * and the card hides its speaker button. Voices often load after the page
 * does (Chrome reports an empty list at first), so the choice is re-made on
 * `voiceschanged`.
 */
export function useSpeech(): { speak: ((text: string) => void) | null } {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(() => {
    const s = synth()
    return s ? pickVoice(s.getVoices()) : null
  })

  useEffect(() => {
    const s = synth()
    if (!s) return
    const update = () => setVoice(pickVoice(s.getVoices()))
    update()
    s.addEventListener?.('voiceschanged', update)
    return () => s.removeEventListener?.('voiceschanged', update)
  }, [])

  const speak = useCallback(
    (text: string) => {
      const s = synth()
      if (!s || !voice) return
      // A second tap restarts rather than queueing behind the first.
      s.cancel()
      const u = new SpeechSynthesisUtterance(text)
      // Setting the voice explicitly is what keeps it on-device: left unset,
      // the browser may fall back to its default, which can be a network voice.
      u.voice = voice
      u.lang = voice.lang
      u.rate = 0.85
      s.speak(u)
    },
    [voice],
  )

  return { speak: voice ? speak : null }
}
