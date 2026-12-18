import { describe, expect, it } from 'vitest'
import { pickVoice, type VoiceLike } from './speech'

const v = (name: string, lang: string, localService = true, isDefault = false): VoiceLike => ({
  name,
  lang,
  localService,
  default: isDefault,
})

describe('pickVoice', () => {
  it('never picks a network voice, even when it is the only English one', () => {
    // Chrome's "Google US English" streams audio from a server.
    expect(pickVoice([v('Google US English', 'en-US', false, true)])).toBeNull()
  })

  it('returns null when there are no voices at all', () => {
    expect(pickVoice([])).toBeNull()
  })

  it('ignores non-English voices', () => {
    expect(pickVoice([v('Thomas', 'fr-FR'), v('Anna', 'de-DE')])).toBeNull()
  })

  it('never picks a novelty voice', () => {
    expect(pickVoice([v('Bad News', 'en-US'), v('Zarvox', 'en-US'), v('Whisper', 'en-US')])).toBeNull()
  })

  it('prefers a natural US voice over a network default', () => {
    const voices = [v('Google US English', 'en-US', false, true), v('Samantha', 'en-US')]
    expect(pickVoice(voices)?.name).toBe('Samantha')
  })

  it('matches preferred voices with an Enhanced or Premium suffix', () => {
    expect(pickVoice([v('Albert', 'en-US'), v('Ava (Premium)', 'en-US')])?.name).toBe('Ava (Premium)')
  })

  it('prefers US English over other English voices of the same preference', () => {
    expect(pickVoice([v('Daniel', 'en-GB'), v('Samantha', 'en-US')])?.name).toBe('Samantha')
  })

  it('falls back to the system default, then any US, then any English voice', () => {
    expect(pickVoice([v('Someone', 'en-GB'), v('Mystery', 'en-US', true, true)])?.name).toBe('Mystery')
    expect(pickVoice([v('Someone', 'en-GB'), v('Other', 'en-US')])?.name).toBe('Other')
    expect(pickVoice([v('Someone', 'en-AU')])?.name).toBe('Someone')
  })

  it('accepts underscore language tags some platforms report', () => {
    expect(pickVoice([v('Samantha', 'en_US')])?.name).toBe('Samantha')
  })
})
