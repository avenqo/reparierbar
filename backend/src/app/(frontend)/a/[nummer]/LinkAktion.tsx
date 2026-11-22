'use client'

import { useEffect, useState } from 'react'
import { fehlerText, leseLink, STATUS_TEXT, type LinkModus } from '../../../../lib/link'

type Auftrag = {
  nummer: string
  status: string
  hersteller?: string | null
  typ?: string | null
  wunschAnkunft?: string | null
  terminAnkunft?: string | null
  vorschlagAnkunft?: string | null
  veranstaltung?: { datum: string; beginn: string; ende: string; ort: string }
}

type Ergebnis = { ok: boolean; text: string }

const knopf = { padding: '0.7rem 1.1rem', fontSize: '1rem', borderRadius: 8, border: '1px solid #1e6f5c', cursor: 'pointer' } as const
const primaer = { ...knopf, background: '#1e6f5c', color: '#fff' } as const
const sekundaer = { ...knopf, background: '#fff', color: '#1e6f5c' } as const

async function post(pfad: string, body: unknown, schluessel?: string): Promise<Ergebnis & { daten?: unknown }> {
  try {
    const r = await fetch(`/api${pfad}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(schluessel ? { 'X-Auftrag-Schluessel': schluessel } : {}) },
      body: JSON.stringify(body ?? {}),
    })
    const daten = await r.json().catch(() => null)
    return r.ok ? { ok: true, text: '', daten } : { ok: false, text: fehlerText(daten, r.status) }
  } catch {
    return { ok: false, text: 'Keine Verbindung. Bitte prüfe deine Internetverbindung.' }
  }
}

/**
 * Wichtig: Nichts, was etwas ändert, läuft beim Laden der Seite. Mail-Programme und Virenscanner rufen Links
 * vorab auf; erst ein Klick auf den Knopf löst "Annehmen", "Ablehnen", "Zurückziehen" oder "Das war ich nicht" aus.
 */
export function LinkAktion({ nummer }: { nummer: string }) {
  const [modus, setModus] = useState<LinkModus | null>(null)
  const [auftrag, setAuftrag] = useState<Auftrag | null>(null)
  const [laden, setLaden] = useState(false)
  const [ergebnis, setErgebnis] = useState<Ergebnis | null>(null)

  useEffect(() => {
    // Auch bei einem Wechsel nur des Fragments (gleiche Seite, anderer Link) neu auswerten.
    const lesen = () => {
      setModus(leseLink(window.location.hash))
      setAuftrag(null)
      setErgebnis(null)
    }
    lesen()
    window.addEventListener('hashchange', lesen)
    return () => window.removeEventListener('hashchange', lesen)
  }, [])

  const schluessel = modus?.art === 'ansehen' ? modus.schluessel : undefined
  useEffect(() => {
    if (!schluessel) return
    fetch('/api/gast/auftrag', { headers: { 'X-Auftrag-Schluessel': schluessel } })
      .then(async (r) => {
        const d = await r.json().catch(() => null)
        if (r.ok) setAuftrag(d as Auftrag)
        else setErgebnis({ ok: false, text: fehlerText(d, r.status) })
      })
      .catch(() => setErgebnis({ ok: false, text: 'Keine Verbindung. Bitte prüfe deine Internetverbindung.' }))
  }, [schluessel])

  const ausfuehren = async (pfad: string, erfolg: string, mitSchluessel?: string) => {
    setLaden(true)
    const r = await post(pfad, modus && 'token' in modus ? { nummer, token: modus.token } : {}, mitSchluessel)
    setLaden(false)
    setErgebnis(r.ok ? { ok: true, text: erfolg } : { ok: false, text: r.text })
    if (r.ok && mitSchluessel && auftrag) setAuftrag({ ...auftrag, status: 'STORNIERT' })
  }

  if (!modus) return <p>Einen Moment …</p>

  if (ergebnis?.ok) {
    return (
      <p role="status" style={{ background: '#e6f4ef', padding: '1rem', borderRadius: 8 }}>
        {ergebnis.text}
      </p>
    )
  }

  const fehler = ergebnis && !ergebnis.ok ? <p role="alert" style={{ color: '#b00020' }}>{ergebnis.text}</p> : null

  if (modus.art === 'unvollstaendig') {
    return <p>Dieser Link ist unvollständig. Bitte öffne ihn direkt aus der Mail oder kopiere ihn vollständig.</p>
  }

  if (modus.art === 'nicht-ich') {
    return (
      <>
        <p>
          Hast du diese Anfrage nicht gestellt? Dann kannst du sie hier zurückweisen. Die Anfrage wird storniert und deine
          E-Mail-Adresse für weitere Anfragen gesperrt.
        </p>
        {fehler}
        <button
          style={primaer}
          disabled={laden}
          onClick={() => ausfuehren('/gast/das-war-ich-nicht', 'Erledigt: Die Anfrage wurde storniert und deine Adresse gesperrt.')}
        >
          Das war ich nicht – Anfrage stornieren
        </button>
      </>
    )
  }

  if (modus.art === 'vorschlag') {
    const erst = modus.aktion
    const zweit = erst === 'annehmen' ? 'ablehnen' : 'annehmen'
    const titel = { annehmen: 'Vorschlag annehmen', ablehnen: 'Vorschlag ablehnen' }
    const erfolg = {
      annehmen: 'Danke: Der Termin ist bestätigt. Du bekommst eine Bestätigung per E-Mail.',
      ablehnen: 'Der Vorschlag wurde abgelehnt. Ein anderer Reparista kann dir einen neuen Termin vorschlagen.',
    }
    return (
      <>
        <p>Ein Reparista hat dir eine andere Ankunftszeit vorgeschlagen. Was möchtest du tun?</p>
        {fehler}
        <p style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button style={primaer} disabled={laden} onClick={() => ausfuehren(`/gast/auftrag/vorschlag/${erst}`, erfolg[erst])}>
            {titel[erst]}
          </button>
          <button style={sekundaer} disabled={laden} onClick={() => ausfuehren(`/gast/auftrag/vorschlag/${zweit}`, erfolg[zweit])}>
            {titel[zweit]}
          </button>
        </p>
      </>
    )
  }

  // ansehen
  const zeit = auftrag?.status === 'BESTAETIGT' ? auftrag.terminAnkunft : (auftrag?.wunschAnkunft ?? null)
  const offen = auftrag && !['ERLEDIGT', 'STORNIERT'].includes(auftrag.status)
  return (
    <>
      {fehler}
      {!auftrag && !ergebnis && <p>Wird geladen …</p>}
      {auftrag && (
        <>
          <p>
            <strong>{STATUS_TEXT[auftrag.status] ?? auftrag.status}</strong>
          </p>
          {(auftrag.hersteller || auftrag.typ) && (
            <p>
              Gerät: {[auftrag.hersteller, auftrag.typ].filter(Boolean).join(' – ')}
            </p>
          )}
          {auftrag.veranstaltung && (
            <p>
              {new Date(auftrag.veranstaltung.datum).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
              {zeit ? `, ${zeit} Uhr` : ''}
              <br />
              {auftrag.veranstaltung.beginn}–{auftrag.veranstaltung.ende} Uhr · {auftrag.veranstaltung.ort}
            </p>
          )}
          {auftrag.status === 'GEGENVORSCHLAG' && auftrag.vorschlagAnkunft && (
            <p>Vorschlag: Bitte komm um {auftrag.vorschlagAnkunft} Uhr. Antworte über die Knöpfe in der Mail oder in der App.</p>
          )}
          {offen && (
            <button style={sekundaer} disabled={laden} onClick={() => ausfuehren('/gast/auftrag/stornieren', 'Deine Anfrage wurde zurückgezogen.', schluessel)}>
              Anfrage zurückziehen
            </button>
          )}
          <p style={{ color: '#555', marginTop: '2rem' }}>
            Tipp: In der App „Ortsfunk Kremmen“ (Bereich Mitmachen, Repair Café) siehst du den Stand deiner Anmeldungen jederzeit.
          </p>
        </>
      )}
    </>
  )
}
