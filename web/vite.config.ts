import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In der Entwicklung leitet Vite alles, was dem Backend gehört, an das laufende Backend weiter
// (Vorgabe http://localhost:3000). Im Betrieb übernimmt das nginx im web-Container (nginx.conf).
const backend = process.env.BACKEND_URL || 'http://localhost:3000'
const anBackend = { target: backend, changeOrigin: false }

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': anBackend,
      '/admin': anBackend,
      '/_next': anBackend,
      '/logo.svg': anBackend,
      '/.well-known': anBackend,
    },
  },
  build: { sourcemap: true },
})
