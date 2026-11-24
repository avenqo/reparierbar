import '@fontsource-variable/atkinson-hyperlegible-next'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { EinstellungenLaden } from './einstellungen'
import './stil.css'

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <EinstellungenLaden>
      <App />
    </EinstellungenLaden>
  </StrictMode>,
)
