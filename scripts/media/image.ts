import sharp from "sharp"
import { CODE_ROWS } from "../../src/model/framecode"

export type Gray = { data: Uint8Array; w: number; h: number }

// Seams and frame matches compare at a quarter of the clip's size (270 px wide at 1080): enough to tell
// pictures apart, small enough that grain and codec noise average out.
export const ANALYSIS_SCALE = 4

export function toGray(rgb: Uint8Array, w: number, h: number, channels = 3): Gray {
  const data = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const p = i * channels
    data[i] = Math.round(0.299 * rgb[p]! + 0.587 * rgb[p + 1]! + 0.114 * rgb[p + 2]!)
  }
  return { data, w, h }
}

type Region = { x: number; y: number; w: number; h: number }

// Area average over a region of the source, which may start and end between pixels: every source pixel
// counts by the share of it inside each output pixel, so no aliasing from the grain.
export function resizeGray(src: Gray, w: number, h: number, region: Region = { x: 0, y: 0, w: src.w, h: src.h }): Gray {
  const data = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    const y0 = region.y + (y * region.h) / h
    const y1 = region.y + ((y + 1) * region.h) / h
    for (let x = 0; x < w; x++) {
      const x0 = region.x + (x * region.w) / w
      const x1 = region.x + ((x + 1) * region.w) / w
      let sum = 0
      let area = 0
      for (let sy = Math.floor(y0); sy < Math.ceil(y1); sy++) {
        const wy = Math.min(sy + 1, y1) - Math.max(sy, y0)
        for (let sx = Math.floor(x0); sx < Math.ceil(x1); sx++) {
          const wx = Math.min(sx + 1, x1) - Math.max(sx, x0)
          sum += src.data[sy * src.w + sx]! * wx * wy
          area += wx * wy
        }
      }
      data[y * w + x] = Math.round(sum / area)
    }
  }
  return { data, w, h }
}

const analysisSize = (w: number, h: number) => ({ w: Math.round(w / ANALYSIS_SCALE), h: Math.round((h - CODE_ROWS) / ANALYSIS_SCALE) })

// A w × h video frame without its frame-code rows, at the analysis size.
export function analysisGray(rgb: Uint8Array, w: number, h: number): Gray {
  const size = analysisSize(w, h)
  return resizeGray(toGray(rgb, w, h), size.w, size.h, { x: 0, y: 0, w, h: h - CODE_ROWS })
}

// A still at the analysis size of a w × h clip, area-averaged from its own pixels over the region the clip
// frames: centre-cropped to the clip's ratio, less the frame-code rows. Nothing is upscaled, so the score does
// not depend on whose resampler upscaled the 896 × 1200 masters.
export async function stillGray(file: string, w: number, h: number): Promise<Gray> {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const scale = Math.max(w / info.width, h / info.height)
  const region = { x: (info.width - w / scale) / 2, y: (info.height - h / scale) / 2, w: w / scale, h: (h - CODE_ROWS) / scale }
  const size = analysisSize(w, h)
  return resizeGray(toGray(data, info.width, info.height), size.w, size.h, region)
}

// Mean SSIM over 8 × 8 windows at a stride of 4, with the usual constants for 8-bit images.
export function ssim(a: Gray, b: Gray): number {
  if (a.w !== b.w || a.h !== b.h) throw new Error(`ssim needs images of one size, not ${a.w} × ${a.h} and ${b.w} × ${b.h}`)
  const C1 = (0.01 * 255) ** 2
  const C2 = (0.03 * 255) ** 2
  const N = 8
  let total = 0
  let windows = 0
  for (let y = 0; y + N <= a.h; y += 4) {
    for (let x = 0; x + N <= a.w; x += 4) {
      let sa = 0
      let sb = 0
      let saa = 0
      let sbb = 0
      let sab = 0
      for (let dy = 0; dy < N; dy++) {
        for (let dx = 0; dx < N; dx++) {
          const i = (y + dy) * a.w + x + dx
          const va = a.data[i]!
          const vb = b.data[i]!
          sa += va
          sb += vb
          saa += va * va
          sbb += vb * vb
          sab += va * vb
        }
      }
      const n = N * N
      const ma = sa / n
      const mb = sb / n
      const va = saa / n - ma * ma
      const vb = sbb / n - mb * mb
      const cov = sab / n - ma * mb
      total += ((2 * ma * mb + C1) * (2 * cov + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2))
      windows++
    }
  }
  return total / windows
}

// Difference hash: 64 bits from a 9 × 8 thumbnail, one per horizontal neighbour pair.
export function dhash(g: Gray): string {
  const t = resizeGray(g, 9, 8)
  let bits = ""
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += t.data[y * 9 + x]! < t.data[y * 9 + x + 1]! ? "1" : "0"
  return bits
}

// The dHash distance with a noise margin: a neighbour pair counts when its brightness steps differ in sign
// (flat being a sign of its own) by more than DHASH_MARGIN levels. On flat sky or a flat fixture, grain
// alone decides which of two equal cells is brighter, and plain dHash counts that as a difference.
export const DHASH_MARGIN = 8

export function dhashDistance(a: Gray, b: Gray): number {
  const ta = resizeGray(a, 9, 8)
  const tb = resizeGray(b, 9, 8)
  let d = 0
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const i = y * 9 + x
      const da = ta.data[i + 1]! - ta.data[i]!
      const db = tb.data[i + 1]! - tb.data[i]!
      if (Math.sign(da) !== Math.sign(db) && Math.abs(da - db) > DHASH_MARGIN) d++
    }
  }
  return d
}

export function hamming(a: string, b: string): number {
  let d = 0
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++
  return d
}
