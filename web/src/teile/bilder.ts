export const MAX_BILDER = 3
export const MAX_BYTES = 5 * 1024 * 1024
export const ERLAUBT = ['image/jpeg', 'image/png', 'image/webp']
const MAX_KANTE = 1600

/**
 * Verkleinert ein Foto schon im Browser auf höchstens 1600 px und speichert es als JPEG.
 * Das spart Datenvolumen, hält Handyfotos unter der 5-MB-Grenze und entfernt EXIF-Daten
 * (auch die GPS-Position), bevor das Bild das Gerät verlässt. Klappt das nicht, geht das Original.
 */
export async function verkleinere(datei: File): Promise<File> {
  try {
    const bild = await createImageBitmap(datei, { imageOrientation: 'from-image' })
    const faktor = Math.min(1, MAX_KANTE / Math.max(bild.width, bild.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bild.width * faktor)
    canvas.height = Math.round(bild.height * faktor)
    const ctx = canvas.getContext('2d')
    if (!ctx) return datei
    ctx.fillStyle = '#fff' // transparente PNGs nicht schwarz werden lassen
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bild, 0, 0, canvas.width, canvas.height)
    bild.close()
    const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/jpeg', 0.85))
    if (!blob) return datei
    return new File([blob], datei.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })
  } catch {
    return datei
  }
}

export function pruefeDatei(d: File): string | null {
  if (!ERLAUBT.includes(d.type)) return `„${d.name}“ ist kein JPEG-, PNG- oder WebP-Bild.`
  if (d.size > MAX_BYTES) return `„${d.name}“ ist größer als 5 MB.`
  return null
}
