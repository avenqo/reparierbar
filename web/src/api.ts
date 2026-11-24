/**
 * Zugriff auf die REST-API des Backends (gleiche Domain, Pfad /api).
 * Vertrag: openapi/openapi.yaml. Gäste schicken den Schlüssel ihres persönlichen Links als X-Auftrag-Schluessel.
 */

export const API = '/api'

export type Status = 'EINGEGANGEN' | 'UEBERNOMMEN' | 'GEGENVORSCHLAG' | 'BESTAETIGT' | 'ERLEDIGT' | 'STORNIERT'

export type Einstellungen = {
  name: string
  kontaktEmail: string | null
  webseiteUrl: string | null
  impressumUrl: string | null
  datenschutzUrl: string | null
  impressum: string | null
  datenschutz: string | null
  einwilligungstext: string
  farbePrimaer: string
  farbeAkzent: string
  farbeText: string
  logoUrl: string | null
}

export type Veranstaltung = {
  id: number
  datum: string
  beginn: string
  ende: string
  letzteAnkunft: string
  rasterMinuten: number
  ort: string
  anmeldeschluss?: string | null
  status: 'GEPLANT' | 'ABGESAGT' | 'ABGESCHLOSSEN'
}

export type Geraetekategorie = { id: number; name: string }

export type BelegungsEintrag = {
  ankunft: string
  geraetekategorie: string | null
  hersteller: string | null
  typ: string | null
  status: 'BESTAETIGT' | 'ANGEFRAGT'
}

export type GastAuftrag = {
  nummer: string
  status: Status
  geraetekategorie: number | null
  hersteller: string | null
  typ: string | null
  fehlerbeschreibung: string | null
  veranstaltung: Pick<Veranstaltung, 'id' | 'datum' | 'beginn' | 'ende' | 'ort'>
  wunschAnkunft: string | null
  terminAnkunft: string | null
  vorschlagAnkunft: string | null
  ergebnis: string | null
  kontakt: { name: string | null; email: string | null; telefon: string | null }
  bilder: { id: number; reihenfolge: number | null }[]
}

export type Anfrage = {
  veranstaltung: number
  geraetekategorie: number
  hersteller?: string
  typ?: string
  fehlerbeschreibung: string
  wunschAnkunft?: string
  kontakt?: { name?: string; email?: string; telefon?: string }
  einwilligung?: boolean
  altcha?: string
}

export type AnfrageAntwort = { nummer: string; status: Status; schluessel: string; link: string }

export class ApiFehler extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

/** Meldung aus einer Payload-Fehlerantwort `{ errors: [{ message }] }`. */
export function fehlerText(antwort: unknown, status: number): string {
  const msg = (antwort as { errors?: { message?: string }[] } | null)?.errors?.[0]?.message
  if (msg) return msg
  if (status === 401 || status === 403) return 'Dieser Link ist nicht (mehr) gültig.'
  if (status === 404) return 'Nicht gefunden.'
  if (status === 409) return 'Der Stand hat sich inzwischen geändert. Bitte lade die Seite neu.'
  if (status === 413) return 'Die Datei ist zu groß.'
  if (status === 429) return 'Zu viele Anfragen. Bitte versuche es in einer Minute noch einmal.'
  return `Das hat nicht geklappt (Fehler ${status}).`
}

type Optionen = { method?: string; body?: unknown; form?: FormData; schluessel?: string; signal?: AbortSignal }

export async function api<T>(pfad: string, o: Optionen = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (o.schluessel) headers['X-Auftrag-Schluessel'] = o.schluessel
  if (o.body !== undefined) headers['Content-Type'] = 'application/json'
  let r: Response
  try {
    r = await fetch(`${API}${pfad}`, {
      method: o.method ?? 'GET',
      headers,
      body: o.form ?? (o.body !== undefined ? JSON.stringify(o.body) : undefined),
      credentials: 'omit', // Gäste ohne Cookies
      signal: o.signal,
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new ApiFehler('Keine Verbindung zum Server. Bitte prüfe deine Internetverbindung.', 0)
  }
  const daten = await r.json().catch(() => null)
  if (!r.ok) throw new ApiFehler(fehlerText(daten, r.status), r.status)
  return daten as T
}

/** Bild des eigenen Auftrags als Object-URL (der Schlüssel muss im Header mit, deshalb kein <img src>). */
export async function ladeBild(id: number, schluessel: string, signal?: AbortSignal): Promise<string> {
  const r = await fetch(`${API}/gast/auftrag/bilder/${id}`, { headers: { 'X-Auftrag-Schluessel': schluessel }, credentials: 'omit', signal })
  if (!r.ok) throw new ApiFehler(fehlerText(null, r.status), r.status)
  return URL.createObjectURL(await r.blob())
}

export const ladeVeranstaltungen = (signal?: AbortSignal) =>
  api<{ docs: Veranstaltung[] }>('/veranstaltungen?where[status][equals]=GEPLANT&sort=datum&limit=50&depth=0', { signal }).then((d) => d.docs)

export const ladeKategorien = (signal?: AbortSignal) =>
  api<{ docs: Geraetekategorie[] }>('/geraetekategorien?sort=reihenfolge&limit=100&depth=0', { signal }).then((d) => d.docs)

export const ladeBelegung = (id: number, signal?: AbortSignal) =>
  api<{ veranstaltung: Veranstaltung; belegung: BelegungsEintrag[] }>(`/veranstaltungen/${id}/belegung`, { signal }).then((d) => d.belegung)
