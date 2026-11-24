import 'altcha'
import 'altcha/i18n/de'
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { API } from '../api'

export type AltchaGriff = { zuruecksetzen: () => void }

type Widget = HTMLElement & { reset?: () => void }

/**
 * ALTCHA-Widget („Ich bin kein Roboter“) ohne Cookies und ohne Drittanbieter: Der Browser löst eine
 * Rechenaufgabe vom eigenen Backend. Sie startet, sobald jemand das Formular ausfüllt (auto="onfocus").
 */
export const Altcha = forwardRef<AltchaGriff, { onLoesung: (payload: string | null) => void }>(function Altcha({ onLoesung }, ref) {
  const widget = useRef<Widget>(null)
  const melde = useRef(onLoesung)
  melde.current = onLoesung

  useImperativeHandle(ref, () => ({
    zuruecksetzen: () => {
      widget.current?.reset?.()
      melde.current(null)
    },
  }))

  useEffect(() => {
    const w = widget.current
    if (!w) return
    const geaendert = (e: Event) => {
      const d = (e as CustomEvent<{ state: string; payload?: string | null }>).detail
      melde.current(d?.state === 'verified' && d.payload ? d.payload : null)
    }
    w.addEventListener('statechange', geaendert)
    return () => w.removeEventListener('statechange', geaendert)
  }, [])

  return (
    <altcha-widget
      ref={widget}
      challenge={`${API}/gast/altcha`}
      auto="onfocus"
      language="de"
      name="altcha"
      configuration={JSON.stringify({ hideFooter: true, hideLogo: true })}
    />
  )
})
