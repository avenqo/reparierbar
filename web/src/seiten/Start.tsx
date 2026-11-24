import { useEffect, useState } from 'react'
import { ladeBelegung, ladeVeranstaltungen, type BelegungsEintrag, type Veranstaltung } from '../api'
import { useEinstellungen, useTitel } from '../einstellungen'
import { Verweis } from '../router'
import { Legende, Zeitleiste } from '../teile/Zeitleiste'
import { ankunftszeiten, anmeldungOffen, datumLang, kommendeTermine, zaehleBelegung, zeitpunkt } from '../zeit'

export function Start() {
  const e = useEinstellungen()
  useTitel()
  const [termine, setTermine] = useState<Veranstaltung[] | null>(null)
  const [fehler, setFehler] = useState<string | null>(null)

  useEffect(() => {
    const ab = new AbortController()
    ladeVeranstaltungen(ab.signal)
      .then((l) => setTermine(kommendeTermine(l)))
      .catch((err: Error) => err.name !== 'AbortError' && setFehler(err.message))
    return () => ab.abort()
  }, [])

  return (
    <>
      <section className="einstieg">
        <h1>Kaputt? Nicht gleich wegwerfen.</h1>
        <p className="vorspann">
          Beim {e.name} reparieren Ehrenamtliche gemeinsam mit dir, was nicht mehr geht: Toaster, Radio, Lampe, Fahrradlicht. Melde dein Gerät
          vorher an, dann kann sich jemand darauf vorbereiten.
        </p>
      </section>

      <section aria-labelledby="termine">
        <h2 id="termine">Nächste Termine</h2>
        {fehler && (
          <p className="fehler" role="alert">
            Die Termine konnten nicht geladen werden. {fehler}
          </p>
        )}
        {!termine && !fehler && <p className="leise">Termine werden geladen …</p>}
        {termine?.length === 0 && (
          <p>
            Gerade ist kein Termin geplant.{' '}
            {e.kontaktEmail ? (
              <>
                Fragen beantworten wir gern unter <a href={`mailto:${e.kontaktEmail}`}>{e.kontaktEmail}</a>.
              </>
            ) : (
              'Schau bald wieder vorbei.'
            )}
          </p>
        )}
        {termine?.map((t) => <Termin key={t.id} termin={t} />)}
      </section>

      <section aria-labelledby="ablauf" className="ablauf">
        <h2 id="ablauf">So läuft es ab</h2>
        <ol>
          <li>
            <strong>Gerät anmelden.</strong> Beschreib kurz, was kaputt ist, gern mit Fotos vom Typenschild.
          </li>
          <li>
            <strong>Wunschzeit wählen.</strong> Mit E-Mail-Adresse kannst du dir eine Ankunftszeit wünschen. Ein Reparista bestätigt sie oder schlägt eine
            andere vor.
          </li>
          <li>
            <strong>Vorbeikommen.</strong> Bring das Gerät mit Zubehör mit. Repariert wird gemeinsam, du schaust zu oder packst mit an.
          </li>
        </ol>
        <p className="leise">Ohne Anmeldung bist du auch willkommen, dann aber ohne feste Zeit.</p>
      </section>
    </>
  )
}

function Termin({ termin: t }: { termin: Veranstaltung }) {
  const [belegung, setBelegung] = useState<BelegungsEintrag[] | null>(null)
  useEffect(() => {
    const ab = new AbortController()
    ladeBelegung(t.id, ab.signal)
      .then(setBelegung)
      .catch(() => setBelegung([]))
    return () => ab.abort()
  }, [t.id])

  const offen = anmeldungOffen(t)
  const anzahl = belegung?.length ?? 0

  return (
    <article className="termin" aria-labelledby={`termin-${t.id}`}>
      <header>
        <h3 id={`termin-${t.id}`}>{datumLang(t.datum)}</h3>
        <p>
          {t.beginn} bis {t.ende} Uhr, Ankunft bis {t.letzteAnkunft} Uhr
          <br />
          {t.ort}
        </p>
        {t.anmeldeschluss && (
          <p className={offen ? 'leise' : 'hinweis-stark'}>
            {offen ? `Anmelden bis ${zeitpunkt(t.anmeldeschluss)}` : 'Die Anmeldung für diesen Termin ist geschlossen. Du kannst trotzdem vorbeikommen.'}
          </p>
        )}
      </header>

      <div className="termin-belegung">
        <p className="leise">
          {belegung === null ? 'Belegung wird geladen …' : anzahl === 0 ? 'Noch keine Geräte angemeldet.' : `${anzahl} ${anzahl === 1 ? 'Gerät' : 'Geräte'} angemeldet:`}
        </p>
        {belegung && anzahl > 0 && (
          <>
            <Zeitleiste zeiten={ankunftszeiten(t)} belegung={zaehleBelegung(belegung)} beschriftung={`Belegung am ${datumLang(t.datum)}`} />
            <Legende />
            <details>
              <summary>Welche Geräte kommen?</summary>
              <ul className="geraeteliste">
                {belegung.map((b, i) => (
                  <li key={i}>
                    <span className="geraet-zeit">{b.ankunft}</span>
                    <span>
                      {b.geraetekategorie ?? 'Gerät'}
                      {(b.hersteller || b.typ) && <span className="leise"> {[b.hersteller, b.typ].filter(Boolean).join(' ')}</span>}
                    </span>
                    <span className="leise">{b.status === 'BESTAETIGT' ? 'bestätigt' : 'angefragt'}</span>
                  </li>
                ))}
              </ul>
            </details>
          </>
        )}
      </div>

      {offen && (
        <Verweis className="knopf" href={`/anmelden?termin=${t.id}`}>
          Gerät für diesen Termin anmelden
        </Verweis>
      )}
    </article>
  )
}
