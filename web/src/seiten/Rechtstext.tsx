import { useEffect } from 'react'
import { useEinstellungen, useTitel } from '../einstellungen'
import { markdownZuHtml } from '../markdown'

/** Impressum und Datenschutzhinweise aus den Einstellungen (Markdown) – oder Weiterleitung auf die externe Seite. */
export function Rechtstext({ art }: { art: 'impressum' | 'datenschutz' }) {
  const e = useEinstellungen()
  const titel = art === 'impressum' ? 'Impressum' : 'Datenschutzhinweise'
  useTitel(titel)
  const extern = art === 'impressum' ? e.impressumUrl : e.datenschutzUrl
  const text = art === 'impressum' ? e.impressum : e.datenschutz

  useEffect(() => {
    if (extern) window.location.replace(extern)
  }, [extern])

  if (extern) return <p className="leise">Weiter zu <a href={extern}>{extern}</a> …</p>
  return (
    <article className="rechtstext">
      <h1>{titel}</h1>
      {text ? <div dangerouslySetInnerHTML={{ __html: markdownZuHtml(text) }} /> : <p>Dieser Text ist noch nicht hinterlegt.</p>}
    </article>
  )
}
