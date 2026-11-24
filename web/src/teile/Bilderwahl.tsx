import { useEffect, useId, useRef, useState } from 'react'
import { ERLAUBT, MAX_BILDER, pruefeDatei, verkleinere } from './bilder'

type Props = {
  bilder: File[]
  onChange: (bilder: File[]) => void
  /** schon gespeicherte Bilder (bei „Meine Anfrage“) */
  vorhanden?: number
}

/** Fotos auswählen (höchstens 3 insgesamt), mit Vorschau und Entfernen. */
export function Bilderwahl({ bilder, onChange, vorhanden = 0 }: Props) {
  const id = useId()
  const eingabe = useRef<HTMLInputElement>(null)
  const [fehler, setFehler] = useState<string | null>(null)
  const [arbeitet, setArbeitet] = useState(false)
  const [urls, setUrls] = useState<string[]>([])
  const frei = MAX_BILDER - vorhanden - bilder.length

  useEffect(() => {
    const u = bilder.map((b) => URL.createObjectURL(b))
    setUrls(u)
    return () => u.forEach((x) => URL.revokeObjectURL(x))
  }, [bilder])

  const gewaehlt = async (liste: FileList | null) => {
    if (!liste?.length) return
    setFehler(null)
    const neu = [...liste]
    if (neu.length > frei) setFehler(`Es gehen höchstens ${MAX_BILDER} Fotos. Die ersten ${frei} sind übernommen.`)
    setArbeitet(true)
    const fertig: File[] = []
    for (const d of neu.slice(0, Math.max(0, frei))) {
      if (!ERLAUBT.includes(d.type)) {
        setFehler(pruefeDatei(d))
        continue
      }
      const klein = await verkleinere(d)
      const f = pruefeDatei(klein)
      if (f) setFehler(f)
      else fertig.push(klein)
    }
    setArbeitet(false)
    onChange([...bilder, ...fertig])
    if (eingabe.current) eingabe.current.value = ''
  }

  return (
    <div className="bilderwahl">
      {bilder.length > 0 && (
        <ul className="vorschau">
          {bilder.map((_, i) => (
            <li key={urls[i] ?? i}>
              {urls[i] && <img src={urls[i]} alt={`Foto ${vorhanden + i + 1}`} />}
              <button type="button" className="knopf-klein" onClick={() => onChange(bilder.filter((_, j) => j !== i))}>
                Entfernen<span className="unsichtbar"> (Foto {vorhanden + i + 1})</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {frei > 0 && (
        <>
          <input
            ref={eingabe}
            id={id}
            className="unsichtbar"
            type="file"
            accept={ERLAUBT.join(',')}
            multiple
            onChange={(e) => gewaehlt(e.target.files)}
          />
          <label htmlFor={id} className="knopf knopf-zweit dateiknopf" aria-busy={arbeitet}>
            {arbeitet ? 'Fotos werden vorbereitet …' : bilder.length || vorhanden ? 'Weiteres Foto hinzufügen' : 'Fotos hinzufügen'}
          </label>
          <p className="hinweis">
            Noch {frei} {frei === 1 ? 'Foto' : 'Fotos'} möglich. Gut sind das Typenschild und die kaputte Stelle. Ortsdaten werden vor dem Hochladen entfernt.
          </p>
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
