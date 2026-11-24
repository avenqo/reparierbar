import type { BelegungsEintrag, Veranstaltung } from './api'

const TZ = 'Europe/Berlin'

/** Kalenderdatum in Berlin als YYYY-MM-DD. */
export function berlinDatum(d: Date | string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(d))
}

/** „Samstag, 6. Dezember 2026“ */
export function datumLang(d: string): string {
  return new Date(d).toLocaleDateString('de-DE', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

/** „Sa., 6. Dez.“ */
export function datumKurz(d: string): string {
  return new Date(d).toLocaleDateString('de-DE', { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short' })
}

/** „5. Dezember, 18:00 Uhr“ */
export function zeitpunkt(d: string): string {
  const t = new Date(d)
  const tag = t.toLocaleDateString('de-DE', { timeZone: TZ, day: 'numeric', month: 'long' })
  const uhr = t.toLocaleTimeString('de-DE', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
  return `${tag}, ${uhr} Uhr`
}

const minuten = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`

/** Mögliche Ankunftszeiten: von Beginn bis zur letzten Ankunft im Raster (wie das Backend prüft). */
export function ankunftszeiten(v: Pick<Veranstaltung, 'beginn' | 'letzteAnkunft' | 'rasterMinuten'>): string[] {
  const raster = v.rasterMinuten > 0 ? v.rasterMinuten : 15
  const zeiten: string[] = []
  for (let m = minuten(v.beginn); m <= minuten(v.letzteAnkunft); m += raster) zeiten.push(hhmm(m))
  return zeiten
}

/** Geplante Termine ab heute (Berliner Datum), aufsteigend. */
export function kommendeTermine(liste: Veranstaltung[], jetzt = new Date()): Veranstaltung[] {
  const heute = berlinDatum(jetzt)
  return liste
    .filter((v) => v.status === 'GEPLANT' && berlinDatum(v.datum) >= heute)
    .sort((a, b) => a.datum.localeCompare(b.datum))
}

export function anmeldungOffen(v: Pick<Veranstaltung, 'anmeldeschluss'>, jetzt = new Date()): boolean {
  return !v.anmeldeschluss || new Date(v.anmeldeschluss) > jetzt
}

export type Zaehlung = { bestaetigt: number; angefragt: number }

/** Belegung je Ankunftszeit. */
export function zaehleBelegung(belegung: BelegungsEintrag[]): Map<string, Zaehlung> {
  const m = new Map<string, Zaehlung>()
  for (const e of belegung) {
    const z = m.get(e.ankunft) ?? { bestaetigt: 0, angefragt: 0 }
    if (e.status === 'BESTAETIGT') z.bestaetigt++
    else z.angefragt++
    m.set(e.ankunft, z)
  }
  return m
}
