import { describe, expect, it } from 'vitest'
import { markdownZuHtml } from '../src/markdown'
import { schriftAuf } from '../src/einstellungen'

describe('markdown', () => {
  it('rendert Markdown und maskiert HTML', () => {
    const html = markdownZuHtml('# Impressum\n\nMax **Kremmen**\n\n<script>alert(1)</script>')
    expect(html).toContain('<strong>Kremmen</strong>')
    expect(html).not.toContain('<script>')
  })
  it('entfernt unsichere Links und Bilder', () => {
    expect(markdownZuHtml('[x](javascript:alert(1))')).not.toContain('javascript:')
    expect(markdownZuHtml('![bild](https://tracker.example/p.gif)')).not.toContain('<img')
    expect(markdownZuHtml('[Mail](mailto:a@b.de)')).toContain('href="mailto:a@b.de"')
  })
})

describe('schriftAuf', () => {
  it('wählt die lesbarere Schrift auf Farbflächen', () => {
    expect(schriftAuf('#1e6f5c')).toBe('#ffffff')
    expect(schriftAuf('#f2a900')).toBe('#1d2b2a')
    expect(schriftAuf('#ffffff')).toBe('#1d2b2a')
  })
})
