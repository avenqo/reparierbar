import { describe, expect, it } from 'vitest'
import { fehlerText } from '../src/api'
import { leseLink, persoenlicherLink } from '../src/link'

describe('leseLink', () => {
  it('erkennt den persönlichen Schlüssel', () => {
    expect(leseLink('#t=abc')).toEqual({ art: 'ansehen', schluessel: 'abc' })
  })
  it('erkennt Gegenvorschlag mit Aktion, Vorgabe annehmen', () => {
    expect(leseLink('#v=tok&aktion=ablehnen')).toEqual({ art: 'vorschlag', token: 'tok', aktion: 'ablehnen' })
    expect(leseLink('#v=tok')).toEqual({ art: 'vorschlag', token: 'tok', aktion: 'annehmen' })
  })
  it('erkennt "Das war ich nicht" vorrangig', () => {
    expect(leseLink('#n=tok&t=abc')).toEqual({ art: 'nicht-ich', token: 'tok' })
  })
  it('meldet unvollständige Links', () => {
    expect(leseLink('')).toEqual({ art: 'unvollstaendig' })
    expect(leseLink('#x=1')).toEqual({ art: 'unvollstaendig' })
  })
  it('baut den persönlichen Link wie das Backend', () => {
    expect(persoenlicherLink('https://rc.example', 'RC-2026-0042', 'k')).toBe('https://rc.example/a/RC-2026-0042#t=k')
  })
})

describe('fehlerText', () => {
  it('nimmt die Meldung des Backends', () => {
    expect(fehlerText({ errors: [{ message: 'Schon storniert.' }] }, 409)).toBe('Schon storniert.')
  })
  it('hat Texte für typische Statuscodes', () => {
    expect(fehlerText(null, 401)).toContain('nicht (mehr) gültig')
    expect(fehlerText(null, 409)).toContain('geändert')
    expect(fehlerText(null, 429)).toContain('Zu viele')
    expect(fehlerText(null, 500)).toContain('500')
  })
})
