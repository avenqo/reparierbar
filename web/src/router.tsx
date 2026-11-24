import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react'

/** Ein kleiner Router über die History-API – für fünf Seiten braucht es keine Bibliothek. */

const abonnenten = new Set<() => void>()
const melde = () => abonnenten.forEach((f) => f())

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', melde)
  window.addEventListener('hashchange', melde)
}

function abonniere(f: () => void) {
  abonnenten.add(f)
  return () => abonnenten.delete(f)
}

const schnappschuss = () => window.location.pathname + window.location.search + window.location.hash

/** Aktueller Ort; rendert neu bei Navigation und bei geändertem Fragment. */
export function useOrt() {
  useSyncExternalStore(abonniere, schnappschuss)
  return {
    pfad: window.location.pathname,
    suche: new URLSearchParams(window.location.search),
    hash: window.location.hash,
    zustand: window.history.state as Record<string, unknown> | null,
  }
}

export function navigiere(ziel: string, o: { zustand?: Record<string, unknown>; ersetzen?: boolean } = {}) {
  if (o.ersetzen) window.history.replaceState(o.zustand ?? null, '', ziel)
  else window.history.pushState(o.zustand ?? null, '', ziel)
  window.scrollTo(0, 0)
  melde()
}

/** Interner Link: wie <a>, aber ohne Neuladen der Seite. */
export function Verweis({ href, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const klick = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigiere(href)
  }
  return <a href={href} onClick={klick} {...rest} />
}
