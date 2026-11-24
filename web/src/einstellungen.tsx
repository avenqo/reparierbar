import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, type Einstellungen } from './api'

/** Vorgaben, falls das Backend (noch) nichts liefert – wie STANDARD im Backend. */
export const VORGABEN: Einstellungen = {
  name: 'Repair Café',
  kontaktEmail: null,
  webseiteUrl: null,
  impressumUrl: null,
  datenschutzUrl: null,
  impressum: null,
  datenschutz: null,
  einwilligungstext:
    'Ich bin damit einverstanden, dass meine Kontaktdaten (Name, E-Mail, Telefon) zur Abstimmung des Reparaturtermins gespeichert und für Mitteilungen zu meiner Anfrage verwendet werden.',
  farbePrimaer: '#1e6f5c',
  farbeAkzent: '#f2a900',
  farbeText: '#1d2b2a',
  logoUrl: null,
}

const Kontext = createContext<Einstellungen>(VORGABEN)
export const useEinstellungen = () => useContext(Kontext)

const HEX = /^#[0-9a-fA-F]{6}$/

function mische(e: Partial<Record<keyof Einstellungen, unknown>>): Einstellungen {
  const r = { ...VORGABEN } as Record<string, unknown>
  for (const k of Object.keys(VORGABEN) as (keyof Einstellungen)[]) {
    const w = e[k]
    if (typeof w === 'string' && w.trim() !== '') r[k] = w
  }
  for (const k of ['farbePrimaer', 'farbeAkzent', 'farbeText'] as const) if (!HEX.test(String(r[k]))) r[k] = VORGABEN[k]
  return r as Einstellungen
}

/** Relative Leuchtdichte nach WCAG. */
function leuchtdichte(hex: string): number {
  const kanal = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * kanal(1) + 0.7152 * kanal(3) + 0.0722 * kanal(5)
}

/** Schrift auf einer Farbfläche: Weiß oder Textfarbe, je nachdem, was mehr Kontrast hat. */
export function schriftAuf(flaeche: string, dunkel = '#1d2b2a'): string {
  const l = leuchtdichte(flaeche)
  const kontrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  return kontrast(l, 1) >= kontrast(l, leuchtdichte(dunkel)) ? '#ffffff' : dunkel
}

function wende(e: Einstellungen) {
  const s = document.documentElement.style
  s.setProperty('--primaer', e.farbePrimaer)
  s.setProperty('--auf-primaer', schriftAuf(e.farbePrimaer, e.farbeText))
  s.setProperty('--akzent', e.farbeAkzent)
  s.setProperty('--auf-akzent', schriftAuf(e.farbeAkzent, e.farbeText))
  s.setProperty('--text', e.farbeText)
  const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (icon && e.logoUrl) icon.href = e.logoUrl
}

/** Name, Farben und Logo kommen zur Laufzeit aus GET /api/globals/einstellungen – nichts muss neu gebaut werden. */
export function EinstellungenLaden({ children }: { children: ReactNode }) {
  const [e, setE] = useState<Einstellungen | null>(null)
  useEffect(() => {
    api<Partial<Record<keyof Einstellungen, unknown>>>('/globals/einstellungen?depth=0')
      .then((d) => mische(d))
      .catch(() => VORGABEN)
      .then((m) => {
        wende(m)
        setE(m)
      })
  }, [])
  if (!e) return null
  return <Kontext.Provider value={e}>{children}</Kontext.Provider>
}

/** Seitentitel im Format „Seite – Name“. */
export function useTitel(seite?: string) {
  const { name } = useEinstellungen()
  useEffect(() => {
    document.title = seite ? `${seite} – ${name}` : name
  }, [seite, name])
}
