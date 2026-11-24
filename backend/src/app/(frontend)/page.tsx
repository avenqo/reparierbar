export default function Startseite() {
  return (
    <main>
      <h1>ReparierBar</h1>
      <p>
        Backend der Terminanmeldung für Repair Cafés. Die REST-Schnittstelle liegt unter <code>/api</code>; Frontends sprechen ausschließlich
        mit ihr. Die Webseite für Gäste (Startseite, Anmeldung, persönliche Links unter <code>/a/…</code>) liefert der web-Container aus, der
        vor diesem Backend steht.
      </p>
      <p>
        <a href="/admin">Admin-Panel</a>
      </p>
    </main>
  )
}
