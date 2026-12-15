export type Gray = { data: Uint8Array; w: number; h: number }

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
