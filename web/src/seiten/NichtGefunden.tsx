import { useTitel } from '../einstellungen'
import { Verweis } from '../router'

export function NichtGefunden() {
  useTitel('Seite nicht gefunden')
  return (
    <>
      <h1>Diese Seite gibt es nicht</h1>
      <p>Vielleicht ist der Link unvollständig. Auf der Startseite findest du die nächsten Termine.</p>
      <p>
        <Verweis className="knopf" href="/">
          Zur Startseite
        </Verweis>
      </p>
    </>
  )
}
