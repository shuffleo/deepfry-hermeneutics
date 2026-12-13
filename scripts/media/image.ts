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

// Area average: every source pixel counts once, so no aliasing from the grain.
export function resizeGray(src: Gray, w: number, h: number): Gray {
  const data = new Uint8Array(w * h)
  for (let y = 0; y < h; y++) {
    const y0 = (y * src.h) / h
    const y1 = ((y + 1) * src.h) / h
    for (let x = 0; x < w; x++) {
      const x0 = (x * src.w) / w
      const x1 = ((x + 1) * src.w) / w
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

export function cropGray(src: Gray, h: number): Gray {
  return { data: src.data.subarray(0, src.w * h), w: src.w, h }
}

// A video frame or a still at the clip's size, without the frame-code rows, at the analysis width.
export function analysisGray(rgb: Uint8Array, w: number, h: number): Gray {
  const body = cropGray(toGray(rgb, w, h), h - CODE_ROWS)
  return resizeGray(body, Math.round(w / ANALYSIS_SCALE), Math.round(body.h / ANALYSIS_SCALE))
}

// A still cropped and scaled the way the synthetic clips and the delivery encode frame it.
export async function stillRgb(file: string, w: number, h: number): Promise<Uint8Array> {
  const { data } = await sharp(file).resize(w, h, { fit: "cover", kernel: "lanczos3" }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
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
