# web – Webseite für Gäste

Die Webseite, über die Gäste ihr Gerät anmelden, ohne Login und ohne Cookies:

| Pfad | Inhalt |
| --- | --- |
| `/` | nächste Termine mit Belegung (Ankunftszeit, Kategorie, Hersteller, Typ, ohne Personendaten) |
| `/anmelden?termin=<id>` | Anmeldeformular: Gerät, Fehlerbeschreibung, bis zu 3 Fotos, Kontakt mit Einwilligung, Wunsch-Ankunftszeit (nur mit E-Mail), ALTCHA |
| `/a/<Nummer>#t=<Schlüssel>` | „Meine Anfrage“: Status, Gegenvorschlag annehmen/ablehnen, Angaben ändern, Fotos ergänzen/entfernen, zurückziehen |
| `/a/<Nummer>#v=<Token>&aktion=…` | Gegenvorschlag aus der Mail beantworten |
| `/a/<Nummer>#n=<Token>` | „Das war ich nicht“ aus der Mail |
| `/impressum`, `/datenschutz` | Texte aus den Einstellungen (Markdown) oder Weiterleitung auf die externe Seite |

Reparistas und Admins arbeiten vorerst im Admin-Panel unter `/admin`.

## Grundsätze

- Spricht ausschließlich die REST-API des Backends an (Vertrag: [`../openapi/openapi.yaml`](../openapi/openapi.yaml)). Keine gemeinsame Laufzeit mit `backend/`.
- Name, Logo und Farben kommen zur Laufzeit aus `GET /api/globals/einstellungen`; jede Kommune setzt ihr Erscheinungsbild im Admin-Panel, nichts muss neu gebaut werden. Die Schriftfarbe auf Knöpfen wählt die Seite nach Kontrast selbst.
- Der Schlüssel des persönlichen Links steht im Fragment (`#t=…`) und erreicht den Server nie; die Seite schickt ihn als Header `X-Auftrag-Schluessel`. Beim Laden ändert die Seite nichts, erst ein Klick (Mail-Scanner rufen Links vorab auf).
- Fotos werden schon im Browser auf 1600 px verkleinert und als JPEG neu gespeichert: kleiner Upload, keine EXIF-/GPS-Daten auf dem Weg zum Server.
- ALTCHA (Proof of Work vom eigenen Backend, `GET /api/gast/altcha`) schützt das Formular, ohne Cookies und ohne Drittanbieter. Die Aufgabe startet, sobald jemand das Formular ausfüllt.
- Schrift: Atkinson Hyperlegible Next (selbst gehostet über `@fontsource`, keine Anfragen an Google).

## Technik

Vite + React + TypeScript, ein kleiner eigener Router (`src/router.tsx`), ein Stylesheet (`src/stil.css`). Formular und Rechtstexte werden erst bei Bedarf nachgeladen.

```
src/
  api.ts            Typen und Aufrufe der REST-API, Fehlertexte
  einstellungen.tsx Einstellungen laden, Farben als CSS-Variablen setzen
  link.ts           Fragment der persönlichen Links, Status-Texte
  zeit.ts           Datum in Berliner Zeit, Ankunftszeiten im Raster, Belegung zählen
  seiten/           Start, Anmelden, MeineAnfrage, Rechtstext, NichtGefunden
  teile/            Zeitleiste (Zollstock), Bilderwahl, Altcha
deploy/
  default.conf.template  nginx im Container: Webseite + Weiterleitung ans Backend + Rate-Limits
```

## Entwickeln

```bash
npm install
npm run dev          # http://localhost:5173; /api, /admin, /logo.svg … gehen an BACKEND_URL (Vorgabe http://localhost:3000)
npm test             # Unit-Tests (Link-Fragment, Zeiten, Markdown, Kontrast)
npm run build        # Typecheck + Build nach dist/
```

## Betrieb

Im Compose-Stack (`../docker-compose.yml`) baut `web` die Seite und liefert sie mit nginx aus. Er ist der einzige Container mit Port nach außen (`127.0.0.1:3100`) und reicht diese Pfade an `backend:3000` weiter: `/api/`, `/admin`, `/_next/`, `/logo.svg`, `/.well-known/`. Für `POST /api/gast/anfrage`, `/api/gast/das-war-ich-nicht`, Login und „Passwort vergessen“ gilt ein Rate-Limit je IP-Adresse (die echte Adresse kommt per `X-Forwarded-For` vom nginx des Servers).

Build-Argument `QUELLCODE_URL` (aus `.env`): zeigt im Fuß einen Link zum Quellcode (AGPL).
