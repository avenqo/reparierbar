import { lazy, Suspense, useEffect, useRef } from 'react'
import { useEinstellungen } from './einstellungen'
import { useOrt, Verweis } from './router'
import { MeineAnfrage } from './seiten/MeineAnfrage'
import { NichtGefunden } from './seiten/NichtGefunden'
import { Start } from './seiten/Start'

// Formular (mit ALTCHA) und Rechtstexte (mit Markdown) erst laden, wenn sie gebraucht werden
const Anmelden = lazy(() => import('./seiten/Anmelden').then((m) => ({ default: m.Anmelden })))
const Rechtstext = lazy(() => import('./seiten/Rechtstext').then((m) => ({ default: m.Rechtstext })))

function Seite({ pfad }: { pfad: string }) {
  if (pfad === '/' || pfad === '') return <Start />
  if (pfad === '/anmelden') return <Anmelden />
  if (pfad === '/impressum') return <Rechtstext art="impressum" />
  if (pfad === '/datenschutz') return <Rechtstext art="datenschutz" />
  const a = /^\/a\/([^/]+)\/?$/.exec(pfad)
  if (a) return <MeineAnfrage nummer={decodeURIComponent(a[1])} />
  return <NichtGefunden />
}

export function App() {
  const e = useEinstellungen()
  const { pfad } = useOrt()
  const haupt = useRef<HTMLElement>(null)

  // Nach einem Seitenwechsel den Fokus auf den Inhalt setzen (Screenreader hören die neue Seite)
  const vorher = useRef(pfad)
  useEffect(() => {
    if (vorher.current === pfad) return
    vorher.current = pfad
    haupt.current?.focus({ preventScroll: true })
  }, [pfad])

  return (
    <>
      <a className="springen" href="#inhalt">
        Zum Inhalt
      </a>
      <header className="kopf">
        <Verweis href="/" className="marke">
          <img src={e.logoUrl || '/logo.svg'} alt="" width={40} height={40} />
          <span>{e.name}</span>
        </Verweis>
        {pfad !== '/anmelden' && (
          <Verweis href="/anmelden" className="knopf knopf-kopf">
            Gerät anmelden
          </Verweis>
        )}
      </header>
      <main id="inhalt" ref={haupt} tabIndex={-1}>
        <Suspense fallback={<p className="leise">Wird geladen …</p>}>
          <Seite pfad={pfad} />
        </Suspense>
      </main>
      <footer className="fuss">
        <nav aria-label="Rechtliches und Kontakt">
          <Verweis href="/impressum">Impressum</Verweis>
          <Verweis href="/datenschutz">Datenschutz</Verweis>
          {e.kontaktEmail && <a href={`mailto:${e.kontaktEmail}`}>Kontakt</a>}
          {e.webseiteUrl && <a href={e.webseiteUrl}>Webseite</a>}
          <a href="/admin">Für Reparistas</a>
        </nav>
        <p>
          Läuft mit ReparierBar, freie Software unter der{' '}
          <a href="https://www.gnu.org/licenses/agpl-3.0.html" rel="noopener">
            AGPL-3.0
          </a>
          {import.meta.env.VITE_QUELLCODE_URL && (
            <>
              {' '}
              (<a href={import.meta.env.VITE_QUELLCODE_URL}>Quellcode</a>)
            </>
          )}
          .
        </p>
      </footer>
    </>
  )
}
