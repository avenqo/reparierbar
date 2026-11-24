import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  api,
  ladeBelegung,
  ladeKategorien,
  ladeVeranstaltungen,
  type Anfrage,
  type AnfrageAntwort,
  type BelegungsEintrag,
  type Geraetekategorie,
  type Veranstaltung,
} from '../api'
import { useEinstellungen, useTitel } from '../einstellungen'
import { navigiere, useOrt, Verweis } from '../router'
import { Altcha, type AltchaGriff } from '../teile/Altcha'
import { Bilderwahl } from '../teile/Bilderwahl'
import { Legende, Zeitleiste } from '../teile/Zeitleiste'
import { ankunftszeiten, anmeldungOffen, datumLang, kommendeTermine, zaehleBelegung } from '../zeit'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function Anmelden() {
  useTitel('Gerät anmelden')
  const e = useEinstellungen()
  const { suche } = useOrt()

  const [termine, setTermine] = useState<Veranstaltung[] | null>(null)
  const [kategorien, setKategorien] = useState<Geraetekategorie[]>([])
  const [ladefehler, setLadefehler] = useState<string | null>(null)
  const [belegung, setBelegung] = useState<BelegungsEintrag[]>([])

  const [terminId, setTerminId] = useState<number | null>(Number(suche.get('termin')) || null)
  const [kategorie, setKategorie] = useState('')
  const [hersteller, setHersteller] = useState('')
  const [typ, setTyp] = useState('')
  const [beschreibung, setBeschreibung] = useState('')
  const [bilder, setBilder] = useState<File[]>([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [telefon, setTelefon] = useState('')
  const [wunsch, setWunsch] = useState<string | null>(null)
  const [einwilligung, setEinwilligung] = useState(false)
  const [altcha, setAltcha] = useState<string | null>(null)
  const altchaRef = useRef<AltchaGriff>(null)

  const [sendet, setSendet] = useState<string | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)

  useEffect(() => {
    const ab = new AbortController()
    Promise.all([ladeVeranstaltungen(ab.signal), ladeKategorien(ab.signal)])
      .then(([v, k]) => {
        const offen = kommendeTermine(v).filter((t) => anmeldungOffen(t))
        setTermine(offen)
        setKategorien(k)
        setTerminId((id) => (offen.some((t) => t.id === id) ? id : (offen[0]?.id ?? null)))
      })
      .catch((err: Error) => err.name !== 'AbortError' && setLadefehler(err.message))
    return () => ab.abort()
  }, [])

  useEffect(() => {
    if (!terminId) return
    const ab = new AbortController()
    ladeBelegung(terminId, ab.signal)
      .then(setBelegung)
      .catch(() => setBelegung([]))
    setWunsch(null)
    return () => ab.abort()
  }, [terminId])

  const termin = termine?.find((t) => t.id === terminId) ?? null
  const zeiten = useMemo(() => (termin ? ankunftszeiten(termin) : []), [termin])
  const zaehlung = useMemo(() => zaehleBelegung(belegung), [belegung])
  const emailOk = EMAIL.test(email.trim())
  const hatKontakt = Boolean(name.trim() || email.trim() || telefon.trim())

  useEffect(() => {
    if (!emailOk) setWunsch(null)
  }, [emailOk])

  const absenden = async (ev: FormEvent) => {
    ev.preventDefault()
    setFehler(null)
    if (!termin) return setFehler('Bitte wähle einen Termin.')
    if (hatKontakt && !einwilligung) return setFehler('Bitte bestätige die Einwilligung zu deinen Kontaktdaten oder lass die Kontaktfelder leer.')
    if (!altcha) return setFehler('Bitte bestätige noch „Ich bin kein Roboter“.')

    const kontakt = { name: name.trim() || undefined, email: email.trim() || undefined, telefon: telefon.trim() || undefined }
    const anfrage: Anfrage & { kanal: 'WEB' } = {
      kanal: 'WEB',
      veranstaltung: termin.id,
      geraetekategorie: Number(kategorie),
      hersteller: hersteller.trim() || undefined,
      typ: typ.trim() || undefined,
      fehlerbeschreibung: beschreibung.trim(),
      wunschAnkunft: emailOk && wunsch ? wunsch : undefined,
      kontakt: hatKontakt ? kontakt : undefined,
      einwilligung: hatKontakt ? einwilligung : undefined,
      altcha,
    }

    setSendet('Anfrage wird gesendet …')
    let antwort: AnfrageAntwort
    try {
      antwort = await api<AnfrageAntwort>('/gast/anfrage', { method: 'POST', body: anfrage })
    } catch (err) {
      setSendet(null)
      setFehler((err as Error).message)
      altchaRef.current?.zuruecksetzen() // jede Lösung gilt nur einmal
      return
    }

    let bilderFehler = 0
    for (let i = 0; i < bilder.length; i++) {
      setSendet(`Foto ${i + 1} von ${bilder.length} wird hochgeladen …`)
      const form = new FormData()
      form.append('file', bilder[i], bilder[i].name)
      await api('/gast/auftrag/bilder', { method: 'POST', form, schluessel: antwort.schluessel }).catch(() => bilderFehler++)
    }
    navigiere(`/a/${encodeURIComponent(antwort.nummer)}#t=${antwort.schluessel}`, {
      zustand: { neu: true, mitEmail: Boolean(kontakt.email), bilderFehler },
    })
  }

  if (ladefehler) {
    return (
      <>
        <h1>Gerät anmelden</h1>
        <p className="fehler" role="alert">
          Das Formular konnte nicht geladen werden. {ladefehler}
        </p>
      </>
    )
  }
  if (!termine) return <p className="leise">Wird geladen …</p>
  if (!termine.length) {
    return (
      <>
        <h1>Gerät anmelden</h1>
        <p>Für die nächsten Termine ist gerade keine Anmeldung möglich.</p>
        <p>
          <Verweis href="/">Zu den Terminen</Verweis>
        </p>
      </>
    )
  }

  return (
    <>
      <h1>Gerät anmelden</h1>
      <p className="vorspann">Je genauer du beschreibst, was nicht geht, desto besser kann sich ein Reparista vorbereiten.</p>

      <form className="formular" onSubmit={absenden}>
        <fieldset>
          <legend>Termin</legend>
          {termine.length === 1 && termin ? (
            <p className="gewaehlt">
              <strong>{datumLang(termin.datum)}</strong>
              <br />
              {termin.beginn} bis {termin.ende} Uhr, {termin.ort}
            </p>
          ) : (
            <div className="feld">
              <label htmlFor="termin">Wann kommst du?</label>
              <select id="termin" value={terminId ?? ''} onChange={(ev) => setTerminId(Number(ev.target.value))} required>
                {termine.map((t) => (
                  <option key={t.id} value={t.id}>
                    {datumLang(t.datum)}, {t.ort}
                  </option>
                ))}
              </select>
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend>Dein Gerät</legend>
          <div className="feld">
            <label htmlFor="kategorie">Was für ein Gerät ist es?</label>
            <select id="kategorie" value={kategorie} onChange={(ev) => setKategorie(ev.target.value)} required>
              <option value="" disabled>
                Bitte wählen
              </option>
              {kategorien.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.name}
                </option>
              ))}
            </select>
          </div>
          <div className="feld-reihe">
            <div className="feld">
              <label htmlFor="hersteller">Hersteller</label>
              <input id="hersteller" value={hersteller} onChange={(ev) => setHersteller(ev.target.value)} maxLength={60} placeholder="z. B. Philips" autoComplete="off" />
            </div>
            <div className="feld">
              <label htmlFor="typ">Typ oder Modell</label>
              <input id="typ" value={typ} onChange={(ev) => setTyp(ev.target.value)} maxLength={60} placeholder="steht oft auf dem Typenschild" autoComplete="off" />
            </div>
          </div>
          <div className="feld">
            <label htmlFor="beschreibung">Was ist kaputt?</label>
            <textarea
              id="beschreibung"
              value={beschreibung}
              onChange={(ev) => setBeschreibung(ev.target.value)}
              required
              maxLength={2000}
              rows={5}
              aria-describedby="beschreibung-hinweis"
            />
            <p className="hinweis" id="beschreibung-hinweis">
              Was passiert, seit wann, was hast du schon versucht? Zum Beispiel: „Geht an, heizt aber nicht mehr. Sicherung ist in Ordnung.“
            </p>
          </div>
        </fieldset>

        <fieldset>
          <legend>Fotos (freiwillig)</legend>
          <Bilderwahl bilder={bilder} onChange={setBilder} />
        </fieldset>

        <fieldset>
          <legend>Kontakt (freiwillig)</legend>
          <p className="hinweis">
            Mit E-Mail-Adresse bekommst du eine Bestätigung und kannst dir eine Ankunftszeit wünschen. Ohne Kontaktdaten kommst du einfach vorbei, dann ohne
            feste Zeit. Kontaktdaten sehen nur der zuständige Reparista und das Orga-Team.
          </p>
          <div className="feld">
            <label htmlFor="name">Name</label>
            <input id="name" value={name} onChange={(ev) => setName(ev.target.value)} maxLength={100} autoComplete="name" />
          </div>
          <div className="feld-reihe">
            <div className="feld">
              <label htmlFor="email">E-Mail</label>
              <input id="email" type="email" value={email} onChange={(ev) => setEmail(ev.target.value)} maxLength={200} autoComplete="email" inputMode="email" />
            </div>
            <div className="feld">
              <label htmlFor="telefon">Telefon</label>
              <input id="telefon" type="tel" value={telefon} onChange={(ev) => setTelefon(ev.target.value)} maxLength={40} autoComplete="tel" />
            </div>
          </div>
          {hatKontakt && (
            <label className="ankreuzen">
              <input type="checkbox" checked={einwilligung} onChange={(ev) => setEinwilligung(ev.target.checked)} required />
              <span>
                {e.einwilligungstext}{' '}
                <a href={e.datenschutzUrl || '/datenschutz'} target="_blank" rel="noopener">
                  Datenschutzhinweise lesen
                </a>
              </span>
            </label>
          )}
        </fieldset>

        {termin && (
          <fieldset>
            <legend>Wunsch-Ankunftszeit</legend>
            {emailOk ? (
              <p className="hinweis">
                Wähl eine Zeit, zu der du kommen möchtest. Eine Reparatur dauert etwa eine Stunde. Die Punkte zeigen, wie viele Geräte zu dieser Zeit schon
                angemeldet sind.
              </p>
            ) : (
              <p className="hinweis-stark">Eine Wunschzeit geht nur mit E-Mail-Adresse, damit wir dir die Bestätigung schicken können.</p>
            )}
            <Zeitleiste
              zeiten={zeiten}
              belegung={zaehlung}
              wahl={wunsch}
              onWahl={setWunsch}
              gesperrt={!emailOk}
              beschriftung={`Ankunftszeit am ${datumLang(termin.datum)}`}
            />
            <div className="zs-fuss">
              <Legende />
              {wunsch && (
                <button type="button" className="knopf-klein" onClick={() => setWunsch(null)}>
                  Ohne Wunschzeit
                </button>
              )}
            </div>
          </fieldset>
        )}

        <fieldset className="absenden">
          <legend className="unsichtbar">Absenden</legend>
          <Altcha ref={altchaRef} onLoesung={setAltcha} />
          {fehler && (
            <p className="fehler" role="alert">
              {fehler}
            </p>
          )}
          <button type="submit" className="knopf" disabled={Boolean(sendet)}>
            {sendet ?? (wunsch ? `Anfrage für ${wunsch} Uhr senden` : 'Anfrage senden')}
          </button>
          <p className="hinweis">
            Kategorie, Hersteller, Typ und Ankunftszeit erscheinen in der öffentlichen Belegung, dein Name und deine Beschreibung nicht.
          </p>
        </fieldset>
      </form>
    </>
  )
}
