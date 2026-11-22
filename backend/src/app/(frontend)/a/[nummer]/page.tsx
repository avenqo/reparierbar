import { LinkAktion } from './LinkAktion'

export const metadata = {
  title: 'Meine Anfrage – ReparierBar',
  // Persönliche Links gehören nicht in Suchmaschinen und geben keinen Referrer weiter.
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}

/**
 * Ziel der persönlichen Links aus den Mails (https://…/a/RC-2026-0042#t=<schluessel>).
 * Alles Weitere passiert im Browser: Das Fragment mit dem Schlüssel erreicht den Server nie.
 * Auf dem Handy kann ein App Link stattdessen die Ortsfunk-App öffnen.
 */
export default async function PersoenlicherLink({ params }: { params: Promise<{ nummer: string }> }) {
  const { nummer } = await params
  return (
    <main>
      <h1>Anfrage {nummer}</h1>
      <LinkAktion nummer={nummer} />
    </main>
  )
}
