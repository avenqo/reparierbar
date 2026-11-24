import { createHmac } from 'node:crypto'
import { CappedMap, createChallenge, randomInt, verifySolution, type Challenge, type Solution } from 'altcha-lib'
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2'
import { fehler } from './fehler'

/**
 * ALTCHA: Spam-Schutz ohne Cookies und ohne Drittanbieter. Der Browser löst eine kleine Rechenaufgabe
 * (Proof of Work); das Backend prüft die Lösung. Kein Tracking, keine externen Server.
 *
 * Umgebungsvariable ALTCHA:
 *  - `web`  (Vorgabe) Pflicht für Anfragen über die Webseite (kanal WEB)
 *  - `alle` Pflicht für jede Gast-Anfrage (sobald die App das Widget kann)
 *  - `aus`  keine Prüfung (nur für Tests)
 */
export type AltchaModus = 'web' | 'alle' | 'aus'

export function altchaModus(): AltchaModus {
  const m = (process.env.ALTCHA || 'web').toLowerCase()
  return m === 'alle' || m === 'aus' ? m : 'web'
}

/** Gültigkeit einer Aufgabe: lange genug, um das Formular in Ruhe auszufüllen. */
export const GUELTIG_MINUTEN = 30

function geheimnis(zweck: string): string {
  const s = process.env.PAYLOAD_SECRET
  if (!s) throw new Error('PAYLOAD_SECRET fehlt')
  return createHmac('sha256', s).update(`altcha:${zweck}`).digest('hex')
}

/** Bereits verwendete Lösungen (gegen Wiederverwendung); reicht für eine Instanz mit einem Prozess. */
const verbraucht = new CappedMap<string, number>({ maxSize: 10_000 })

export async function neueAufgabe(): Promise<Challenge> {
  return createChallenge({
    algorithm: 'PBKDF2/SHA-256',
    cost: 5_000,
    counter: randomInt(5_000, 10_000),
    deriveKey,
    expiresAt: new Date(Date.now() + GUELTIG_MINUTEN * 60_000),
    hmacSignatureSecret: geheimnis('signatur'),
    hmacKeySignatureSecret: geheimnis('schluessel'),
  })
}

function lesePayload(wert: unknown): { challenge: Challenge; solution: Solution } | null {
  if (typeof wert !== 'string' || !wert || wert.length > 10_000) return null
  try {
    const d = JSON.parse(Buffer.from(wert, 'base64').toString('utf8'))
    return d && typeof d === 'object' && d.challenge?.parameters && d.solution ? d : null
  } catch {
    return null
  }
}

/** Prüft die ALTCHA-Lösung aus dem Formular; wirft 403 mit verständlicher Meldung. */
export async function pruefeAltcha(wert: unknown): Promise<void> {
  const p = lesePayload(wert)
  if (!p) throw fehler(403, 'Bitte bestätige zuerst „Ich bin kein Roboter“.')
  const id = p.challenge.parameters.nonce
  if (verbraucht.has(id)) throw fehler(403, 'Die Prüfung „Ich bin kein Roboter“ wurde schon verwendet. Bitte bestätige sie noch einmal.')
  const r = await verifySolution({
    challenge: p.challenge,
    solution: p.solution,
    deriveKey,
    hmacSignatureSecret: geheimnis('signatur'),
    hmacKeySignatureSecret: geheimnis('schluessel'),
  }).catch(() => null)
  if (!r?.verified) {
    throw fehler(403, r?.expired ? 'Die Prüfung „Ich bin kein Roboter“ ist abgelaufen. Bitte bestätige sie noch einmal.' : 'Die Prüfung „Ich bin kein Roboter“ ist fehlgeschlagen. Bitte noch einmal versuchen.')
  }
  verbraucht.set(id, Date.now())
}
