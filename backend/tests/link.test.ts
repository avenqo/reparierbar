import { describe, expect, it } from 'vitest'
import { fehlerText, leseLink } from '../src/lib/link'

describe('leseLink', () => {
  it('erkennt den persönlichen Schlüssel', () => {
    expect(leseLink('#t=abc')).toEqual({ art: 'ansehen', schluessel: 'abc' })
  })
  it('erkennt Annehmen und Ablehnen, Standard ist Annehmen', () => {
    expect(leseLink('#v=tok&aktion=annehmen')).toEqual({ art: 'vorschlag', token: 'tok', aktion: 'annehmen' })
    expect(leseLink('#v=tok&aktion=ablehnen')).toEqual({ art: 'vorschlag', token: 'tok', aktion: 'ablehnen' })
    expect(leseLink('#v=tok&aktion=unsinn')).toEqual({ art: 'vorschlag', token: 'tok', aktion: 'annehmen' })
  })
  it('erkennt "Das war ich nicht"', () => {
    expect(leseLink('#n=xyz')).toEqual({ art: 'nicht-ich', token: 'xyz' })
  })
  it('"Das war ich nicht" geht vor, damit nie versehentlich etwas anderes ausgelöst wird', () => {
    expect(leseLink('#t=abc&n=xyz').art).toBe('nicht-ich')
  })
  it('leeres oder unbekanntes Fragment ist unvollständig', () => {
    expect(leseLink('')).toEqual({ art: 'unvollstaendig' })
    expect(leseLink('#foo=bar')).toEqual({ art: 'unvollstaendig' })
  })
  it('Token mit Sonderzeichen bleibt erhalten', () => {
    expect(leseLink('#t=a-b_c.d')).toEqual({ art: 'ansehen', schluessel: 'a-b_c.d' })
  })
})

describe('fehlerText', () => {
  it('nimmt die Meldung des Servers', () => {
    expect(fehlerText({ errors: [{ message: 'Schon storniert.' }] }, 409)).toBe('Schon storniert.')
  })
  it('hat verständliche Standardtexte', () => {
    expect(fehlerText(null, 401)).toContain('nicht (mehr) gültig')
    expect(fehlerText(null, 409)).toContain('geändert')
    expect(fehlerText(null, 429)).toContain('Zu viele')
    expect(fehlerText(null, 500)).toContain('500')
  })
})
