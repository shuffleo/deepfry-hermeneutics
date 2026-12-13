import { mkdir } from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"

// A JPEG master at the given size that carries EXIF and an ICC profile, as the Gemini masters do.
export async function fixtureJpeg(file: string, w: number, h: number): Promise<string> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <defs><linearGradient id="g" x2="1" y2="1"><stop offset="0" stop-color="#e0218a"/><stop offset="1" stop-color="#1b3fd6"/></linearGradient></defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
    <circle cx="${w * 0.3}" cy="${h * 0.35}" r="${w * 0.18}" fill="#ffd400"/>
    <rect x="${w * 0.55}" y="${h * 0.6}" width="${w * 0.3}" height="${h * 0.25}" fill="#0a0a0a"/>
  </svg>`
  await sharp(Buffer.from(svg))
    .withExif({ IFD0: { Copyright: "fixture", ImageDescription: "HK-Maxxing fixture" } })
    .withIccProfile("p3")
    .jpeg({ quality: 92 })
    .toFile(file)
  return file
}

// Three stills whose shapes differ enough that their dHashes lie far apart.
const SHAPES = [
  (w: number, h: number) => `<rect width="${w}" height="${h / 2}" fill="#fff"/>`,
  (w: number, h: number) => `<rect width="${w / 2}" height="${h}" fill="#fff"/>`,
  (w: number, h: number) => `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 3}" fill="#fff"/><rect y="${h * 0.8}" width="${w}" height="${h * 0.2}" fill="#888"/>`,
]

export async function fixtureStills(dir: string, w: number, h: number): Promise<string[]> {
  await mkdir(dir, { recursive: true })
  return Promise.all(
    SHAPES.map(async (shape, i) => {
      const file = path.join(dir, `${String(i + 1).padStart(2, "0")}.jpeg`)
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#202020"/>${shape(w, h)}</svg>`
      await sharp(Buffer.from(svg)).jpeg({ quality: 95 }).toFile(file)
      return file
    }),
  )
}
