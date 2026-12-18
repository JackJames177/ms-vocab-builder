/**
 * Choosing a voice for the tap-to-hear pronunciation button.
 *
 * Only on-device voices are ever used. Some browser voices (Chrome's
 * "Google …" voices, for one) are network-backed and would send the word to a
 * server, which would break the app's zero-network rule. Those report
 * `localService === false` and are excluded here; when no on-device English
 * voice exists, the button is simply not shown.
 */

/** The fields of SpeechSynthesisVoice this module reads, so tests can pass plain objects. */
export interface VoiceLike {
  name: string
  lang: string
  localService: boolean
  default: boolean
}

/**
 * Natural-sounding Apple voices, best first. iPad and Mac ship these on-device;
 * Samantha has been the iOS en-US default for years. Names can carry a
 * "(Enhanced)" or "(Premium)" suffix, so they match on prefix.
 */
const PREFERRED = [
  'Samantha',
  'Ava',
  'Allison',
  'Susan',
  'Alex',
  'Tom',
  'Nicky',
  'Aaron',
  'Zoe',
  'Evan',
  'Nathan',
  'Karen',
  'Daniel',
  'Moira',
  'Tessa',
]

/**
 * Apple's novelty and robotic voices. They are on-device and English, so the
 * filters above would admit them, but "Bad News" or "Zarvox" reading a
 * vocabulary word teaches the wrong pronunciation.
 */
const NOVELTY = [
  'Albert',
  'Bad News',
  'Bahh',
  'Bells',
  'Boing',
  'Bubbles',
  'Cellos',
  'Deranged',
  'Good News',
  'Hysterical',
  'Jester',
  'Junior',
  'Organ',
  'Pipe Organ',
  'Princess',
  'Ralph',
  'Superstar',
  'Trinoids',
  'Whisper',
  'Wobble',
  'Zarvox',
  'Fred',
  'Kathy',
  'Eddy',
  'Flo',
  'Grandma',
  'Grandpa',
  'Reed',
  'Rocko',
  'Sandy',
  'Shelley',
]

const baseName = (v: VoiceLike) => v.name.replace(/\s*\(.*\)\s*$/, '').trim()
const isEnglish = (v: VoiceLike) => /^en(?:[-_]|$)/i.test(v.lang)
const isUS = (v: VoiceLike) => /^en[-_]us$/i.test(v.lang)

/**
 * The voice to pronounce words with, or null when no acceptable on-device
 * English voice exists (the button is then hidden).
 *
 * Order: a known natural voice (US first), then the system default, then any
 * other US voice, then any other English voice. Never a network voice, never
 * a novelty voice.
 */
export function pickVoice<V extends VoiceLike>(voices: readonly V[]): V | null {
  const usable = voices.filter(
    (v) => v.localService === true && isEnglish(v) && !NOVELTY.includes(baseName(v)),
  )
  if (usable.length === 0) return null

  const rank = (v: V): number => {
    const preferred = PREFERRED.indexOf(baseName(v))
    if (preferred >= 0) return (isUS(v) ? 0 : 100) + preferred
    if (v.default) return 200
    return isUS(v) ? 300 : 400
  }
  // Stable: ties keep the browser's own order.
  return usable
    .map((v, i) => ({ v, i }))
    .sort((a, b) => rank(a.v) - rank(b.v) || a.i - b.i)[0].v
}
