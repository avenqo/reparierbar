import type { Zaehlung } from '../zeit'

/**
 * Die Ankunftszeiten eines Termins als Zollstock: jede Stunde ein Glied, jede mögliche Ankunft ein Strich.
 * Punkte zeigen, wie viele Geräte zu dieser Zeit schon angemeldet sind (gefüllt = bestätigt, Ring = angefragt).
 * Mit `onWahl` ist die Leiste eine Auswahl (Radio-Gruppe), sonst eine reine Anzeige.
 */
type Props = {
  zeiten: string[]
  belegung: Map<string, Zaehlung>
  wahl?: string | null
  onWahl?: (zeit: string) => void
  name?: string
  gesperrt?: boolean
  beschriftung: string
}

const MAX_PUNKTE = 4

function Punkte({ z }: { z?: Zaehlung }) {
  if (!z) return <span className="zs-punkte" aria-hidden="true" />
  const punkte = [...Array(z.bestaetigt).fill('voll'), ...Array(z.angefragt).fill('ring')] as string[]
  const rest = punkte.length - MAX_PUNKTE
  return (
    <span className="zs-punkte" aria-hidden="true">
      {punkte.slice(0, rest > 0 ? MAX_PUNKTE - 1 : MAX_PUNKTE).map((art, i) => (
        <i key={i} className={`zs-punkt zs-${art}`} />
      ))}
      {rest > 0 && <span className="zs-mehr">+{rest + 1}</span>}
    </span>
  )
}

export function beschreibeBelegung(z?: Zaehlung): string {
  if (!z) return 'noch frei'
  const teile = []
  if (z.bestaetigt) teile.push(`${z.bestaetigt} bestätigt`)
  if (z.angefragt) teile.push(`${z.angefragt} angefragt`)
  return teile.join(', ')
}

export function Zeitleiste({ zeiten, belegung, wahl, onWahl, name = 'ankunft', gesperrt, beschriftung }: Props) {
  // Nach Stunden gruppieren: ein Glied je Stunde
  const glieder = new Map<string, string[]>()
  for (const z of zeiten) glieder.set(z.slice(0, 2), [...(glieder.get(z.slice(0, 2)) ?? []), z])

  const strich = (z: string) => {
    const zaehlung = belegung.get(z)
    const volleStunde = z.endsWith(':00')
    const inhalt = (
      <>
        <span className="zs-strich" aria-hidden="true" />
        <span className={volleStunde ? 'zs-zeit zs-stunde' : 'zs-zeit'}>{volleStunde ? z.slice(0, 2) : z.slice(3)}</span>
        <Punkte z={zaehlung} />
      </>
    )
    if (!onWahl) {
      return (
        <li key={z} className="zs-feld" aria-label={`${z} Uhr: ${beschreibeBelegung(zaehlung)}`}>
          {inhalt}
        </li>
      )
    }
    return (
      <label key={z} className="zs-feld zs-waehlbar">
        <input
          type="radio"
          name={name}
          value={z}
          checked={wahl === z}
          disabled={gesperrt}
          onChange={() => onWahl(z)}
          aria-label={`${z} Uhr, ${beschreibeBelegung(zaehlung)}`}
        />
        {inhalt}
      </label>
    )
  }

  const leiste = [...glieder.entries()].map(([stunde, zs]) =>
    onWahl ? (
      <div key={stunde} className="zs-glied">
        {zs.map(strich)}
      </div>
    ) : (
      <li key={stunde} className="zs-glied">
        <ul>{zs.map(strich)}</ul>
      </li>
    ),
  )

  return onWahl ? (
    <div className={gesperrt ? 'zollstock zs-gesperrt' : 'zollstock'} role="radiogroup" aria-label={beschriftung}>
      {leiste}
    </div>
  ) : (
    <ul className="zollstock" aria-label={beschriftung}>
      {leiste}
    </ul>
  )
}

export function Legende() {
  return (
    <p className="zs-legende">
      <span>
        <i className="zs-punkt zs-voll" aria-hidden="true" /> bestätigt
      </span>
      <span>
        <i className="zs-punkt zs-ring" aria-hidden="true" /> angefragt
      </span>
    </p>
  )
}
