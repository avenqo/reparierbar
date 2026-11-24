import type { Status } from './api'

/**
 * Auswertung des Fragments eines persönlichen Links (`/a/RC-2026-0042#…`).
 *
 * Das Fragment erreicht den Server nie (nicht in Logs, nicht bei Mail-Scannern):
 *  - `#t=<schluessel>`            Anfrage ansehen, ergänzen, zurückziehen
 *  - `#v=<token>&aktion=annehmen` Gegenvorschlag beantworten (oder `ablehnen`)
 *  - `#n=<token>`                 "Das war ich nicht"
 */
export type LinkModus =
  | { art: 'ansehen'; schluessel: string }
  | { art: 'vorschlag'; token: string; aktion: 'annehmen' | 'ablehnen' }
  | { art: 'nicht-ich'; token: string }
  | { art: 'unvollstaendig' }

export function leseLink(hash: string): LinkModus {
  const p = new URLSearchParams(hash.replace(/^#/, ''))
  const n = p.get('n')
  if (n) return { art: 'nicht-ich', token: n }
  const v = p.get('v')
  if (v) {
    const aktion = p.get('aktion') === 'ablehnen' ? 'ablehnen' : 'annehmen'
    return { art: 'vorschlag', token: v, aktion }
  }
  const t = p.get('t')
  if (t) return { art: 'ansehen', schluessel: t }
  return { art: 'unvollstaendig' }
}

/** Der persönliche Link zur Anfrage (so, wie er auch in den Mails steht). */
export function persoenlicherLink(origin: string, nummer: string, schluessel: string): string {
  return `${origin}/a/${encodeURIComponent(nummer)}#t=${schluessel}`
}

/** Status für Gäste: kurze Überschrift und was als Nächstes passiert. */
export const STATUS: Record<Status, { titel: string; text: string }> = {
  EINGEGANGEN: {
    titel: 'Angefragt',
    text: 'Deine Anfrage ist da. Sobald sich ein Reparista dein Gerät vornimmt oder deinen Termin bestätigt, bekommst du Bescheid.',
  },
  UEBERNOMMEN: {
    titel: 'In Vorbereitung',
    text: 'Ein Reparista hat dein Gerät übernommen und bereitet sich darauf vor.',
  },
  GEGENVORSCHLAG: {
    titel: 'Neue Uhrzeit vorgeschlagen',
    text: 'Ein Reparista schlägt dir eine andere Ankunftszeit vor. Bitte sag Bescheid, ob sie dir passt.',
  },
  BESTAETIGT: {
    titel: 'Termin bestätigt',
    text: 'Es ist jemand für dein Gerät da. Bring es bitte mit Zubehör (Netzteil, Kabel) mit.',
  },
  ERLEDIGT: { titel: 'Abgeschlossen', text: 'Diese Reparatur ist abgeschlossen. Danke, dass du da warst!' },
  STORNIERT: { titel: 'Zurückgezogen', text: 'Diese Anfrage ist storniert.' },
}

export const ERGEBNIS: Record<string, string> = {
  REPARIERT: 'Repariert',
  TEILWEISE: 'Teilweise repariert',
  NICHT_REPARIERBAR: 'Nicht reparierbar',
  NICHT_ERSCHIENEN: 'Nicht erschienen',
}
