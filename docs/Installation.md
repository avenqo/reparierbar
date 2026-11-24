# Installation auf einem Server (Docker)

Ziel: eine laufende Instanz unter einer eigenen Domain, z. B. `https://reparierbar.kremmener.info`.
Voraussetzungen: ein Linux-Server mit Docker (Compose v2) und nginx, eine Domain, ein SMTP-Zugang für Mails (optional, aber für Rückmeldungen an Gäste nötig).

## 1. DNS (Beispiel ALL-INKL)

Beim Domainanbieter einen **A-Record** für `reparierbar.kremmener.info` auf die öffentliche IPv4-Adresse des Servers setzen
(IP des Servers: auf dem Server `curl -4 ifconfig.me`; bei IPv6 zusätzlich einen `AAAA`-Record).

ALL-INKL: KAS → Domain → `kremmener.info` → Einstellungen bearbeiten → DNS-Einstellungen → neuen DNS-Eintrag anlegen:
Name `reparierbar`, Typ `A`, Wert = Server-IP. Keine „Subdomain“ im KAS anlegen: Das erzeugt Webspace bei ALL-INKL und eigene DNS-Einträge.

Hinweise:
- Der Name im Eintrag muss **genau** dem Hostnamen entsprechen, den du später überall verwendest. Steht dort `reparierbar`, ist die Adresse `reparierbar.kremmener.info`.
- Gibt es einen Wildcard-Eintrag (`*  CNAME  …kasserver.com.`), landet jeder Name ohne eigenen Eintrag beim ALL-INKL-Webspace (Antwort 404 vom falschen Server). Ein eigener A-Record hat Vorrang vor der Wildcard.
- Die Mail-Einträge (MX, SPF, DMARC) der Hauptdomain bleiben unverändert. Sie gelten aber **nicht** für Adressen auf der Subdomain, siehe „Mail auf der Subdomain“ unten.
- Die Wirkung tritt meist nach Minuten ein, höchstens bis zum Ablauf der TTL (oft 1 Stunde).

Prüfen (am Mac oder auf dem Server):

```bash
dig +short reparierbar.kremmener.info
dig +short reparierbar.kremmener.info @8.8.8.8
```

Beide müssen die Server-IP zeigen. Erst danach das Zertifikat (Schritt 4) holen, sonst scheitert es.

### Mail auf der Subdomain (z. B. `system@reparierbar.kremmener.info`)

Wird für diese Subdomain ein Postfach genutzt (Absender der ReparierBar, Empfang von Antworten), braucht sie **eigene Mail-Einträge**.
Ohne sie ging die Mail bisher über die Wildcard zu ALL-INKL; mit eigenem A-Record geht sie stattdessen an den eigenen Server und kommt nicht an.

| Name | Typ | Wert | Priorität |
|---|---|---|---|
| `reparierbar` | `MX` | `w022519c.kasserver.com.` (derselbe Wert wie beim MX der Hauptdomain) | 10 |
| `reparierbar` | `TXT` | `v=spf1 include:spf.kasserver.com ~all` | – |

Der SPF-Eintrag enthält absichtlich kein `a mx` wie bei der Hauptdomain: `a` zeigt auf den eigenen Server. DMARC wird von der Hauptdomain geerbt.
Im KAS muss die Subdomain als Mail-Domain bekannt sein und das Postfach genau auf `…@reparierbar.kremmener.info` lauten.

Prüfen: `dig +short MX reparierbar.kremmener.info @8.8.8.8` zeigt den Eintrag, dann eine Testmail **von einem anderen Anbieter** senden.
Direkte SMTP-Tests (`nc … 25`) von einem Heimanschluss werden wegen Spam-Schutz oft abgelehnt und sagen nichts über echte Zustellung.
Nach der Änderung kann es bis zum Ablauf der TTL (bis zu etwa einer Stunde) dauern, bis Mailserver anderer Anbieter den neuen MX kennen. Mail, die in der Zwischenzeit gesendet wurde, wird meist später zugestellt.

## 2. Code auf den Server

Beliebiges Verzeichnis, hier `<VERZEICHNIS>` genannt (der Pfad ist egal; alle Befehle laufen darin):

```bash
git clone https://github.com/avenqo/reparierbar.git <VERZEICHNIS>
cd <VERZEICHNIS>
```

(Ist das Repository privat, vorher einen Deploy-Key oder Token einrichten.)

## 3. Konfiguration

```bash
cp .env.example .env
# Zufallswert für PAYLOAD_SECRET erzeugen und eintragen:
openssl rand -base64 48
nano .env
```

Wichtig in `.env`:

| Variable | Wert |
|---|---|
| `PAYLOAD_SECRET` | langer Zufallswert. **Nie ändern und sichern:** daraus entstehen die Mail-Tokens, ein Wechsel entwertet alle Links |
| `PUBLIC_URL` | `https://reparierbar.kremmener.info`: die Adresse, die Gäste im Browser sehen (ohne Port). Sie steckt in den Mail-Links, steuert das Secure-Cookie und die Origin-Prüfung. Auch im Docker nötig; nach einer Änderung genügt `docker compose up -d`. Zum Testen vor dem Zertifikat vorübergehend `http://…` |
| `PORT` | optional, Host-Port für nginx (Vorgabe `3100`, nur auf `127.0.0.1`) |
| `INSTANZ_NAME` | Vorgabename, später im Admin-Panel änderbar |
| `MAIL_FROM`, `SMTP_*` | Absenderadresse und SMTP-Zugang des Postfachs. ALL-INKL: Host `w022519c.kasserver.com`, Port 587 (STARTTLS); `SMTP_USER` ist der Postfach-Login aus dem KAS (meist nicht die Mailadresse). Werte im KAS beim Postfach prüfen |
| `ALTCHA` | Spam-Schutz im Anmeldeformular: `web` (Vorgabe, Pflicht für die Webseite), `alle` (auch für die App, sobald sie es kann), `aus` |
| `QUELLCODE_URL` | optional, Link zum Quellcode im Fuß der Webseite (AGPL: wer die Software verändert betreibt, muss den Quellcode anbieten) |
| `ANDROID_*`, `IOS_APP_ID` | später für App Links der Ortsfunk-App |

## 4. Starten und nginx einrichten

```bash
cd <VERZEICHNIS>
docker compose up -d --build
docker compose ps
docker compose logs -f backend
```

Es laufen zwei Container: `web` (nginx mit der Webseite für Gäste) und dahinter `backend` (API, Admin-Panel, Jobs). Nach außen hört nur `web`, und zwar nur auf `127.0.0.1:3100` (nicht öffentlich); er reicht `/api`, `/admin` und die übrigen Backend-Pfade an `backend` weiter und begrenzt Anmeldungen und Login-Versuche je IP-Adresse (Rate-Limit).
Der Dienst ist also nur lokal erreichbar. Test **auf dem Server**: `curl -i http://127.0.0.1:3100/api/health` muss `200` liefern.
Beim ersten Start dauert es etwa 40 Sekunden (Migration). Dann nginx (alle Befehle ebenfalls auf dem Server, per SSH):

0. Wo liegt die Konfiguration? `sudo nginx -T | grep -E "include|configuration file"` zeigt es. Üblich unter Debian/Ubuntu: `/etc/nginx/sites-available/` plus Link in `sites-enabled/`, sonst `/etc/nginx/conf.d/`.
1. `deploy/nginx.conf.beispiel` nach `/etc/nginx/sites-available/repaircafe` kopieren, `server_name` und bei geändertem `PORT` den Port anpassen, nach `sites-enabled` verlinken.
   Wichtig: `client_max_body_size 25m;` (Foto-Uploads) und die Header `Host` und `X-Forwarded-Proto`.
2. `sudo nginx -t && sudo systemctl reload nginx`
3. HTTPS: `sudo certbot --nginx -d reparierbar.kremmener.info` (ergänzt den 443-Block und die Weiterleitung von http auf https).
4. Firewall: 80 und 443 offen.

## 5. Prüfen

Vom Mac aus, zuerst ohne HTTPS, mit `-i` (zeigt Statuszeile und Fehler; `-s` allein verschweigt sie):

```bash
curl -i http://reparierbar.kremmener.info/api/health
curl -i https://reparierbar.kremmener.info/api/health
curl -s https://reparierbar.kremmener.info/api/globals/einstellungen | head -c 300
```

Dann im Browser `https://reparierbar.kremmener.info` (Webseite für Gäste) und `https://reparierbar.kremmener.info/admin` (Admin-Panel) öffnen.

Eingrenzen, wenn es nicht klappt (von innen nach außen):

| Test | Wo | Bedeutet |
|---|---|---|
| `curl -i http://127.0.0.1:3100/healthz` | Server | Webseiten-Container läuft (sonst `docker compose logs web`) |
| `curl -i http://127.0.0.1:3100/api/health` | Server | Backend läuft und ist über `web` erreichbar (502 = Backend startet noch oder ist abgestürzt: `docker compose logs backend`) |
| `curl -i -H "Host: reparierbar.kremmener.info" http://127.0.0.1/api/health` | Server | nginx leitet richtig weiter (404/Directus-Seite = Site nicht aktiv, `server_name` falsch) |
| `curl -v http://reparierbar.kremmener.info/api/health` | Mac | von außen erreichbar (Timeout = Firewall, auch im Strato-Kundenbereich prüfen) |
| `dig +short reparierbar.kremmener.info @8.8.8.8` | Mac | DNS stimmt (alte oder keine IP = A-Record/Name prüfen, warten) |

## 6. Erste Einrichtung

1. **Ersten Benutzer registrieren** (Formular erscheint beim ersten Aufruf von `/admin`). Er wird automatisch Admin. Das sollte sofort passieren, bevor jemand anderes die Seite findet.
2. **Einstellungen:** Name, Nummern-Präfix, Farben, Logo-URL, Standardzeiten (10:00–14:00, letzte Ankunft 13:00, Raster 15 min), Löschfrist.
3. **Rechtliches:** Impressum, Datenschutzhinweise (Vorlage: `docs/Datenschutz-Vorlage.md`) und Einwilligungstext eintragen. Prüfen: `/impressum` und `/datenschutz`.
4. **Gerätekategorien** und **Veranstaltungen** (die festen Termine) anlegen.
5. **Reparistas** anlegen (Benutzer, Rolle „Reparista“).
6. **Mail testen:** Passwort-Reset für einen Benutzer auslösen oder eine Test-Anmeldung mit eigener Adresse machen. Kommt nichts an: `docker compose logs backend`, SMTP-Werte prüfen (Port 587 mit STARTTLS bzw. 465).

## 7. Betrieb

- **Daten:** alles liegt im Docker-Volume `reparierbar_daten` (SQLite unter `/data/db`, Bilder unter `/data/bilder`).
- **Datensicherung (täglich per Cron):**

  ```bash
  docker run --rm -v reparierbar_daten:/data -v /var/backups/reparierbar:/backup alpine \
    tar czf /backup/reparierbar-$(date +%F).tar.gz -C /data .
  ```

  Und `.env` (v. a. `PAYLOAD_SECRET`) getrennt sichern. Sicherungen enthalten Personendaten: verschlüsselt und nicht öffentlich ablegen.
- **Update:**

  ```bash
  cd <VERZEICHNIS> && git pull
  docker compose up -d --build
  ```

  Datenbank-Migrationen laufen beim Start automatisch. Vorher sichern.
- **Logs:** `docker compose logs -f backend`. Zeitgesteuerte Aufgaben (Erinnerungen 10:00, Löschung 03:30, Mail-Versand) laufen im Backend selbst, kein Cron nötig.
- **Neustart nach Reboot:** Container haben `restart: unless-stopped`.

## 8. Fehlersuche

| Symptom | Ursache |
|---|---|
| Zertifikat wird nicht ausgestellt | DNS zeigt noch nicht auf den Server, oder Port 80/443 gesperrt |
| 404 von einer fremden Seite | DNS zeigt noch auf den ALL-INKL-Webspace (Wildcard-CNAME), A-Record mit exaktem Namen fehlt |
| Login im Admin klappt, danach sofort abgemeldet | `PUBLIC_URL` stimmt nicht mit der Adresse im Browser überein (http/https, Domain) |
| Fehler „CSRF“/„Origin“ bei Anfragen | dito, bzw. Web-Frontend-Domain fehlt in `CORS_ORIGINS` |
| Uploads schlagen fehl (413) | `client_max_body_size` in nginx zu klein |
| Mails kommen nicht an | `SMTP_*`, `MAIL_FROM` (Absenderdomain, SPF/DKIM beim Mailanbieter) prüfen |
| Container startet nicht | `docker compose logs backend`; häufig fehlt `PAYLOAD_SECRET` |
| „Zu viele Anfragen“ (429) beim Testen | Rate-Limit im `web`-Container (6 Anmeldungen bzw. 10 Logins je Minute und IP); eine Minute warten |
| „Ich bin kein Roboter“ hängt oder schlägt fehl | Browser zu alt (ohne Web Crypto) oder Uhr des Servers falsch; zum Eingrenzen vorübergehend `ALTCHA=aus` |
