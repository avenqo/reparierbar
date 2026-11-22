/**
 * Auswertung des Fragments eines persönlichen Links (`/a/RC-2026-0042#…`).
 *
 * Das Fragment erreicht den Server nie (nicht in Logs, nicht bei Mail-Scannern):
 *  - `#t=<schluessel>`            Anfrage ansehen/zurückziehen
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

/** Meldung aus einer Payload-Fehlerantwort `{ errors: [{ message }] }`. */
export function fehlerText(antwort: unknown, status: number): string {
  const msg = (antwort as { errors?: { message?: string }[] } | null)?.errors?.[0]?.message
  if (msg) return msg
  if (status === 401 || status === 403) return 'Dieser Link ist nicht (mehr) gültig.'
  if (status === 409) return 'Der Stand hat sich inzwischen geändert. Bitte lade die Seite neu.'
  if (status === 429) return 'Zu viele Anfragen. Bitte versuche es in einer Minute noch einmal.'
  return `Das hat nicht geklappt (Fehler ${status}).`
}

export const STATUS_TEXT: Record<string, string> = {
  EINGEGANGEN: 'Eingegangen – noch hat sich kein Reparista festgelegt',
  UEBERNOMMEN: 'Übernommen – ein Reparista bereitet sich auf dein Gerät vor',
  GEGENVORSCHLAG: 'Gegenvorschlag offen',
  BESTAETIGT: 'Termin bestätigt',
  ERLEDIGT: 'Erledigt',
  STORNIERT: 'Storniert',
}
