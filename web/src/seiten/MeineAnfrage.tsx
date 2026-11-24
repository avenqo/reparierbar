import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, ladeBild, type GastAuftrag, type Status } from '../api'
import { useTitel } from '../einstellungen'
import { ERGEBNIS, leseLink, persoenlicherLink, STATUS, type LinkModus } from '../link'
import { useOrt, Verweis } from '../router'
import { Bilderwahl } from '../teile/Bilderwahl'
import { MAX_BILDER } from '../teile/bilder'
import { datumLang } from '../zeit'

const AKTIV: Status[] = ['EINGEGANGEN', 'UEBERNOMMEN', 'GEGENVORSCHLAG', 'BESTAETIGT']

/** Persönliche Links gehören nicht in Suchmaschinen. */
function useNoIndex() {
  useEffect(() => {
    const m = document.createElement('meta')
    m.name = 'robots'
    m.content = 'noindex, nofollow'
    document.head.appendChild(m)
    return () => m.remove()
  }, [])
}

/**
 * Ziel der persönlichen Links (https://…/a/RC-2026-0042#t=<schluessel>). Das Fragment mit dem Schlüssel
 * erreicht den Server nie. Wichtig: Nichts, was etwas ändert, läuft beim Laden – Mail-Programme rufen
 * Links vorab auf; erst ein Klick löst eine Aktion aus.
 */
export function MeineAnfrage({ nummer }: { nummer: string }) {
  useTitel(`Anfrage ${nummer}`)
  useNoIndex()
  const { hash } = useOrt()
  const modus = leseLink(hash)

  return (
    <>
      <h1>
        Anfrage <span className="nummer">{nummer}</span>
      </h1>
      <Inhalt key={hash} nummer={nummer} modus={modus} />
    </>
  )
}

function Inhalt({ nummer, modus }: { nummer: string; modus: LinkModus }) {
  if (modus.art === 'unvollstaendig') {
    return <p>Dieser Link ist unvollständig. Öffne ihn bitte direkt aus der Mail oder kopiere ihn vollständig, auch den Teil nach dem #.</p>
  }
  if (modus.art === 'nicht-ich') return <NichtIch nummer={nummer} token={modus.token} />
  if (modus.art === 'vorschlag') return <VorschlagPerMail nummer={nummer} token={modus.token} aktion={modus.aktion} />
  return <Ansicht nummer={nummer} schluessel={modus.schluessel} />
}

function Erledigt({ text }: { text: string }) {
  return (
    <p className="erfolg" role="status">
      {text}
    </p>
  )
}

function NichtIch({ nummer, token }: { nummer: string; token: string }) {
  const [laden, setLaden] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const [fertig, setFertig] = useState(false)
  if (fertig) return <Erledigt text="Erledigt: Die Anfrage ist storniert und deine E-Mail-Adresse für weitere Anfragen gesperrt." />
  return (
    <>
      <p>
        Du hast diese Anfrage nicht gestellt? Dann kannst du sie hier zurückweisen. Sie wird storniert, und mit deiner E-Mail-Adresse sind keine weiteren
        Anfragen mehr möglich.
      </p>
      {fehler && (
        <p className="fehler" role="alert">
          {fehler}
        </p>
      )}
      <button
        className="knopf"
        disabled={laden}
        onClick={async () => {
          setLaden(true)
          setFehler(null)
          try {
            await api('/gast/das-war-ich-nicht', { method: 'POST', body: { nummer, token } })
            setFertig(true)
          } catch (e) {
            setFehler((e as Error).message)
          }
          setLaden(false)
        }}
      >
        Das war ich nicht – Anfrage stornieren
      </button>
    </>
  )
}

const VORSCHLAG = {
  annehmen: { knopf: 'Neue Uhrzeit annehmen', erfolg: 'Danke, der Termin ist bestätigt. Du bekommst eine Bestätigung per E-Mail.' },
  ablehnen: { knopf: 'Passt mir nicht', erfolg: 'Du hast den Vorschlag abgelehnt. Ein Reparista kann dir eine andere Zeit vorschlagen.' },
} as const

function VorschlagPerMail({ nummer, token, aktion }: { nummer: string; token: string; aktion: 'annehmen' | 'ablehnen' }) {
  const [laden, setLaden] = useState(false)
  const [fehler, setFehler] = useState<string | null>(null)
  const [fertig, setFertig] = useState<string | null>(null)
  if (fertig) return <Erledigt text={fertig} />
  const antworte = async (a: 'annehmen' | 'ablehnen') => {
    setLaden(true)
    setFehler(null)
    try {
      await api(`/gast/auftrag/vorschlag/${a}`, { method: 'POST', body: { nummer, token } })
      setFertig(VORSCHLAG[a].erfolg)
    } catch (e) {
      setFehler((e as Error).message)
    }
    setLaden(false)
  }
  const reihenfolge = aktion === 'annehmen' ? (['annehmen', 'ablehnen'] as const) : (['ablehnen', 'annehmen'] as const)
  return (
    <>
      <p>Ein Reparista hat dir eine andere Ankunftszeit vorgeschlagen (siehe Mail). Passt sie dir?</p>
      {fehler && (
        <p className="fehler" role="alert">
          {fehler}
        </p>
      )}
      <p className="knopfreihe">
        {reihenfolge.map((a, i) => (
          <button key={a} className={i === 0 ? 'knopf' : 'knopf knopf-zweit'} disabled={laden} onClick={() => antworte(a)}>
            {VORSCHLAG[a].knopf}
          </button>
        ))}
      </p>
    </>
  )
}

function Ansicht({ nummer, schluessel }: { nummer: string; schluessel: string }) {
  const { zustand } = useOrt()
  const neu = zustand?.neu === true
  const [a, setA] = useState<GastAuftrag | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)
  const [meldung, setMeldung] = useState<string | null>(null)
  const [laden, setLaden] = useState(false)

  const lade = useCallback(
    (signal?: AbortSignal) =>
      api<GastAuftrag>('/gast/auftrag', { schluessel, signal })
        .then((d) => {
          setA(d)
          setFehler(null)
        })
        .catch((e: Error) => e.name !== 'AbortError' && setFehler(e.message)),
    [schluessel],
  )
  useEffect(() => {
    const ab = new AbortController()
    lade(ab.signal)
    return () => ab.abort()
  }, [lade])

  const aktion = async (pfad: string, erfolg: string) => {
    setLaden(true)
    setFehler(null)
    setMeldung(null)
    try {
      await api(pfad, { method: 'POST', schluessel })
      setMeldung(erfolg)
      await lade()
    } catch (e) {
      setFehler((e as Error).message)
    }
    setLaden(false)
  }

  if (!a) {
    return fehler ? (
      <p className="fehler" role="alert">
        {fehler}
      </p>
    ) : (
      <p className="leise">Wird geladen …</p>
    )
  }

  if (a.nummer !== nummer) {
    return <p className="fehler">Dieser Link passt nicht zur Anfrage {nummer}. Öffne ihn bitte direkt aus der Mail.</p>
  }

  const aktiv = AKTIV.includes(a.status)
  const status = STATUS[a.status]
  const zeit = a.status === 'BESTAETIGT' ? a.terminAnkunft : a.wunschAnkunft

  return (
    <>
      {neu && <Neu nummer={a.nummer} schluessel={schluessel} mitEmail={zustand?.mitEmail === true} bilderFehler={Number(zustand?.bilderFehler) || 0} />}

      <section className={`status status-${a.status.toLowerCase()}`} aria-labelledby="status-titel">
        <h2 id="status-titel">{status.titel}</h2>
        <p>{status.text}</p>
        {a.ergebnis && <p>Ergebnis: {ERGEBNIS[a.ergebnis] ?? a.ergebnis}</p>}
        {a.status === 'GEGENVORSCHLAG' && a.vorschlagAnkunft && (
          <>
            <p className="vorschlag">
              Vorschlag: <strong>{a.vorschlagAnkunft} Uhr</strong>
              {a.wunschAnkunft && <span className="leise"> statt {a.wunschAnkunft} Uhr</span>}
            </p>
            <p className="knopfreihe">
              <button className="knopf" disabled={laden} onClick={() => aktion('/gast/auftrag/vorschlag/annehmen', VORSCHLAG.annehmen.erfolg)}>
                {VORSCHLAG.annehmen.knopf}
              </button>
              <button className="knopf knopf-zweit" disabled={laden} onClick={() => aktion('/gast/auftrag/vorschlag/ablehnen', VORSCHLAG.ablehnen.erfolg)}>
                {VORSCHLAG.ablehnen.knopf}
              </button>
            </p>
          </>
        )}
      </section>

      {meldung && <Erledigt text={meldung} />}
      {fehler && (
        <p className="fehler" role="alert">
          {fehler}
        </p>
      )}

      <dl className="angaben">
        <div>
          <dt>Termin</dt>
          <dd>
            {datumLang(a.veranstaltung.datum)}
            <br />
            {zeit
              ? `${a.status === 'BESTAETIGT' ? 'Ankunft' : 'Wunsch-Ankunft'} ${zeit} Uhr`
              : `ohne feste Zeit, ${a.veranstaltung.beginn} bis ${a.veranstaltung.ende} Uhr`}
            <br />
            {a.veranstaltung.ort}
          </dd>
        </div>
        {(a.kontakt.name || a.kontakt.email || a.kontakt.telefon) && (
          <div>
            <dt>Kontakt</dt>
            <dd>{[a.kontakt.name, a.kontakt.email, a.kontakt.telefon].filter(Boolean).join(', ')}</dd>
          </div>
        )}
      </dl>

      <Geraet a={a} schluessel={schluessel} aktiv={aktiv} onGeaendert={setA} />

      {aktiv && <Zurueckziehen laden={laden} onBestaetigt={() => aktion('/gast/auftrag/stornieren', 'Deine Anfrage ist zurückgezogen.')} />}

      <p className="leise abstand">
        <Verweis href="/">Zu den Terminen</Verweis>
      </p>
    </>
  )
}

function Neu({ nummer, schluessel, mitEmail, bilderFehler }: { nummer: string; schluessel: string; mitEmail: boolean; bilderFehler: number }) {
  const link = persoenlicherLink(window.location.origin, nummer, schluessel)
  const [kopiert, setKopiert] = useState(false)
  return (
    <section className="neu" aria-labelledby="neu-titel">
      <h2 id="neu-titel">Deine Anfrage ist angekommen</h2>
      {mitEmail ? (
        <p>Wir haben dir eine Mail mit diesem Link geschickt. Über ihn kannst du deine Anfrage jederzeit ansehen, ergänzen oder zurückziehen.</p>
      ) : (
        <p>
          <strong>Speichere dir diesen Link</strong>, zum Beispiel als Lesezeichen. Ohne E-Mail-Adresse ist er der einzige Weg zu deiner Anfrage.
        </p>
      )}
      <div className="link-kasten">
        <input readOnly value={link} aria-label="Persönlicher Link" onFocus={(e) => e.target.select()} />
        <button
          type="button"
          className="knopf knopf-zweit"
          onClick={async () => {
            await navigator.clipboard?.writeText(link).catch(() => undefined)
            setKopiert(true)
          }}
        >
          {kopiert ? 'Kopiert' : 'Link kopieren'}
        </button>
      </div>
      {bilderFehler > 0 && (
        <p className="fehler" role="alert">
          {bilderFehler === 1 ? 'Ein Foto konnte' : `${bilderFehler} Fotos konnten`} nicht hochgeladen werden. Du kannst es unten noch einmal versuchen.
        </p>
      )}
    </section>
  )
}

function Geraet({ a, schluessel, aktiv, onGeaendert }: { a: GastAuftrag; schluessel: string; aktiv: boolean; onGeaendert: (a: GastAuftrag) => void }) {
  const [bearbeiten, setBearbeiten] = useState(false)
  const [hersteller, setHersteller] = useState(a.hersteller ?? '')
  const [typ, setTyp] = useState(a.typ ?? '')
  const [beschreibung, setBeschreibung] = useState(a.fehlerbeschreibung ?? '')
  const [fehler, setFehler] = useState<string | null>(null)
  const [laden, setLaden] = useState(false)

  const speichern = async (ev: FormEvent) => {
    ev.preventDefault()
    setLaden(true)
    setFehler(null)
    try {
      const neu = await api<GastAuftrag>('/gast/auftrag', {
        method: 'PATCH',
        schluessel,
        body: { hersteller: hersteller.trim(), typ: typ.trim(), fehlerbeschreibung: beschreibung.trim() },
      })
      onGeaendert(neu)
      setBearbeiten(false)
    } catch (e) {
      setFehler((e as Error).message)
    }
    setLaden(false)
  }

  return (
    <section className="geraet" aria-labelledby="geraet-titel">
      <h2 id="geraet-titel">Dein Gerät</h2>
      {bearbeiten ? (
        <form className="formular" onSubmit={speichern}>
          <div className="feld-reihe">
            <div className="feld">
              <label htmlFor="g-hersteller">Hersteller</label>
              <input id="g-hersteller" value={hersteller} onChange={(e) => setHersteller(e.target.value)} maxLength={60} />
            </div>
            <div className="feld">
              <label htmlFor="g-typ">Typ oder Modell</label>
              <input id="g-typ" value={typ} onChange={(e) => setTyp(e.target.value)} maxLength={60} />
            </div>
          </div>
          <div className="feld">
            <label htmlFor="g-beschreibung">Was ist kaputt?</label>
            <textarea id="g-beschreibung" value={beschreibung} onChange={(e) => setBeschreibung(e.target.value)} required maxLength={2000} rows={5} />
          </div>
          {fehler && (
            <p className="fehler" role="alert">
              {fehler}
            </p>
          )}
          <p className="knopfreihe">
            <button className="knopf" disabled={laden}>
              Änderungen speichern
            </button>
            <button type="button" className="knopf knopf-zweit" onClick={() => setBearbeiten(false)}>
              Abbrechen
            </button>
          </p>
        </form>
      ) : (
        <>
          <p>
            <strong>{[a.hersteller, a.typ].filter(Boolean).join(' ') || 'Ohne Hersteller und Typ'}</strong>
          </p>
          {a.fehlerbeschreibung && <p className="beschreibung">{a.fehlerbeschreibung}</p>}
          {aktiv && (
            <button className="knopf-klein" onClick={() => setBearbeiten(true)}>
              Angaben ändern
            </button>
          )}
        </>
      )}
      <Fotos a={a} schluessel={schluessel} aktiv={aktiv} onGeaendert={onGeaendert} />
    </section>
  )
}

function Fotos({ a, schluessel, aktiv, onGeaendert }: { a: GastAuftrag; schluessel: string; aktiv: boolean; onGeaendert: (a: GastAuftrag) => void }) {
  const [urls, setUrls] = useState<Record<number, string>>({})
  const [neue, setNeue] = useState<File[]>([])
  const [fehler, setFehler] = useState<string | null>(null)
  const [laden, setLaden] = useState(false)
  const ids = a.bilder.map((b) => b.id).join(',')

  useEffect(() => {
    const ab = new AbortController()
    const erstellt: string[] = []
    Promise.all(
      a.bilder.map((b) =>
        ladeBild(b.id, schluessel, ab.signal)
          .then((u) => {
            erstellt.push(u)
            return [b.id, u] as const
          })
          .catch(() => null),
      ),
    ).then((paare) => setUrls(Object.fromEntries(paare.filter((p) => p !== null))))
    return () => {
      ab.abort()
      erstellt.forEach((u) => URL.revokeObjectURL(u))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, schluessel])

  const neuLaden = async () => onGeaendert(await api<GastAuftrag>('/gast/auftrag', { schluessel }))

  const hochladen = async () => {
    setLaden(true)
    setFehler(null)
    for (const f of neue) {
      const form = new FormData()
      form.append('file', f, f.name)
      try {
        await api('/gast/auftrag/bilder', { method: 'POST', form, schluessel })
      } catch (e) {
        setFehler((e as Error).message)
        break
      }
    }
    setNeue([])
    await neuLaden().catch(() => undefined)
    setLaden(false)
  }

  const entfernen = async (id: number) => {
    setLaden(true)
    setFehler(null)
    try {
      await api(`/gast/auftrag/bilder?id=${id}`, { method: 'DELETE', schluessel })
      await neuLaden()
    } catch (e) {
      setFehler((e as Error).message)
    }
    setLaden(false)
  }

  if (!a.bilder.length && !aktiv) return null
  return (
    <div className="fotos">
      <h3>Fotos</h3>
      {a.bilder.length > 0 ? (
        <ul className="vorschau">
          {a.bilder.map((b, i) => (
            <li key={b.id}>
              {urls[b.id] ? <img src={urls[b.id]} alt={`Foto ${i + 1}`} /> : <span className="bild-platzhalter" aria-hidden="true" />}
              {aktiv && (
                <button className="knopf-klein" disabled={laden} onClick={() => entfernen(b.id)}>
                  Entfernen<span className="unsichtbar"> (Foto {i + 1})</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="leise">Noch keine Fotos.</p>
      )}
      {aktiv && a.bilder.length < MAX_BILDER && (
        <>
          <Bilderwahl bilder={neue} onChange={setNeue} vorhanden={a.bilder.length} />
          {neue.length > 0 && (
            <button className="knopf" disabled={laden} onClick={hochladen}>
              {laden ? 'Wird hochgeladen …' : neue.length === 1 ? 'Foto hochladen' : `${neue.length} Fotos hochladen`}
            </button>
          )}
        </>
      )}
      {fehler && (
        <p className="fehler" role="alert">
          {fehler}
        </p>
      )}
    </div>
  )
}

function Zurueckziehen({ laden, onBestaetigt }: { laden: boolean; onBestaetigt: () => void }) {
  const [sicher, setSicher] = useState(false)
  return (
    <section className="zurueckziehen" aria-label="Anfrage zurückziehen">
      {sicher ? (
        <>
          <p>Willst du die Anfrage wirklich zurückziehen? Das lässt sich nicht rückgängig machen.</p>
          <p className="knopfreihe">
            <button className="knopf knopf-warnung" disabled={laden} onClick={onBestaetigt}>
              Ja, zurückziehen
            </button>
            <button className="knopf knopf-zweit" onClick={() => setSicher(false)}>
              Nein, behalten
            </button>
          </p>
        </>
      ) : (
        <button className="knopf-klein" onClick={() => setSicher(true)}>
          Anfrage zurückziehen
        </button>
      )}
    </section>
  )
}
