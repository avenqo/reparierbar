import { describe, expect, it } from 'vitest'
import type { Veranstaltung } from '../src/api'
import { ankunftszeiten, anmeldungOffen, berlinDatum, kommendeTermine, zaehleBelegung } from '../src/zeit'

const v = (id: number, datum: string, status: Veranstaltung['status'] = 'GEPLANT'): Veranstaltung => ({
  id,
  datum,
  beginn: '10:00',
  ende: '14:00',
  letzteAnkunft: '13:00',
  rasterMinuten: 15,
  ort: 'Gemeindehaus',
  status,
})

describe('zeit', () => {
  it('rechnet das Datum in Berliner Zeit', () => {
    expect(berlinDatum('2026-12-05T23:30:00.000Z')).toBe('2026-12-06')
    expect(berlinDatum('2026-07-05T22:30:00.000Z')).toBe('2026-07-06')
  })
  it('liefert die Ankunftszeiten im Raster bis zur letzten Ankunft', () => {
    const z = ankunftszeiten({ beginn: '10:00', letzteAnkunft: '13:00', rasterMinuten: 15 })
    expect(z[0]).toBe('10:00')
    expect(z.at(-1)).toBe('13:00')
    expect(z).toHaveLength(13)
    expect(ankunftszeiten({ beginn: '09:30', letzteAnkunft: '10:40', rasterMinuten: 20 })).toEqual(['09:30', '09:50', '10:10', '10:30'])
  })
  it('zeigt nur geplante Termine ab heute, sortiert', () => {
    const jetzt = new Date('2026-12-06T15:00:00.000Z')
    const liste = [v(3, '2027-01-10T12:00:00.000Z'), v(1, '2026-12-05T12:00:00.000Z'), v(2, '2026-12-06T12:00:00.000Z'), v(4, '2026-12-20T12:00:00.000Z', 'ABGESAGT')]
    expect(kommendeTermine(liste, jetzt).map((t) => t.id)).toEqual([2, 3])
  })
  it('prüft den Anmeldeschluss', () => {
    const jetzt = new Date('2026-12-01T10:00:00.000Z')
    expect(anmeldungOffen({ anmeldeschluss: null }, jetzt)).toBe(true)
    expect(anmeldungOffen({ anmeldeschluss: '2026-12-01T09:00:00.000Z' }, jetzt)).toBe(false)
    expect(anmeldungOffen({ anmeldeschluss: '2026-12-02T09:00:00.000Z' }, jetzt)).toBe(true)
  })
  it('zählt die Belegung je Uhrzeit', () => {
    const m = zaehleBelegung([
      { ankunft: '10:00', status: 'BESTAETIGT', geraetekategorie: null, hersteller: null, typ: null },
      { ankunft: '10:00', status: 'ANGEFRAGT', geraetekategorie: null, hersteller: null, typ: null },
      { ankunft: '11:15', status: 'ANGEFRAGT', geraetekategorie: null, hersteller: null, typ: null },
    ])
    expect(m.get('10:00')).toEqual({ bestaetigt: 1, angefragt: 1 })
    expect(m.get('11:15')).toEqual({ bestaetigt: 0, angefragt: 1 })
    expect(m.has('12:00')).toBe(false)
  })
})
