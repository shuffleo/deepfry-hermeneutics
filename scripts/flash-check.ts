// WCAG 2.3.1's general and red flash thresholds over a run of screen captures, per the plan's Flash check section.
// Each capture is RGBA at one CSS pixel per pixel, pushed in page-time order.
//
// A pixel makes a transition when its relative luminance moves 0.1 or more against its last extreme, the darker side
// under 0.80; a red one when, saturated red (R / (R + G + B) ≥ 0.8), its (R − G − B) × 320 moves more than 20. A
// 341 × 256 field (a 10° visual field at 1024 × 768), slid by a quarter of itself, makes a transition when pixels moving
// the same way in the same capture cover more than 25% of it. A flash is a pair of opposite field transitions, and no
// field may hold more than 3 flashes, or 3 red flashes, in any second.

export const FIELD = { w: 341, h: 256 }
export const LIMITS = { step: 0.1, darkMax: 0.8, share: 0.25, redShare: 0.8, redStep: 20, windowMs: 1000, maxFlashes: 3 }

const LINEAR = Float64Array.from({ length: 256 }, (_, v) => {
  const s = v / 255
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
})

export function luminance(r: number, g: number, b: number): number {
  return 0.2126 * LINEAR[r]! + 0.7152 * LINEAR[g]! + 0.0722 * LINEAR[b]!
}

// (R − G − B) × 320 on linear values for a saturated red, else 0.
export function redness(r: number, g: number, b: number): number {
  const R = LINEAR[r]!
  const G = LINEAR[g]!
  const B = LINEAR[b]!
  const sum = R + G + B
  return sum > 0 && R / sum >= LIMITS.redShare ? Math.max(0, (R - G - B) * 320) : 0
}

export type Field = { x: number; y: number; w: number; h: number }

function starts(total: number, size: number, step: number) {
  const out: number[] = []
  for (let p = 0; p + size < total; p += step) out.push(p)
  out.push(total - size)
  return [...new Set(out)]
}

export function fieldsOf(width: number, height: number): Field[] {
  const w = Math.min(FIELD.w, width)
  const h = Math.min(FIELD.h, height)
  const xs = starts(width, w, Math.round(FIELD.w / 4))
  const ys = starts(height, h, Math.round(FIELD.h / 4))
  return ys.flatMap((y) => xs.map((x) => ({ x, y, w, h })))
}

// One pixel's transitions with hysteresis: its last extreme since its last transition, and that transition's way.
class Transitions {
  readonly hi: Float32Array
  readonly lo: Float32Array
  readonly way: Int8Array
  readonly up: Uint8Array
  readonly down: Uint8Array
  started = false

  constructor(
    n: number,
    private readonly step: number,
    private readonly darkMax: number,
    private readonly strict: boolean,
  ) {
    this.hi = new Float32Array(n)
    this.lo = new Float32Array(n)
    this.way = new Int8Array(n)
    this.up = new Uint8Array(n)
    this.down = new Uint8Array(n)
  }

  private moved(by: number) {
    return this.strict ? by > this.step : by >= this.step
  }

  // Marks this capture's transitions in `up` and `down`, and returns how many there were.
  update(values: Float32Array): number {
    this.up.fill(0)
    this.down.fill(0)
    if (!this.started) {
      this.hi.set(values)
      this.lo.set(values)
      this.started = true
      return 0
    }
    let count = 0
    const { hi, lo, way, up, down, darkMax } = this
    for (let i = 0; i < values.length; i++) {
      const v = values[i]!
      const w = way[i]!
      if (w >= 0 && this.moved(hi[i]! - v) && v < darkMax) {
        way[i] = -1
        lo[i] = v
        down[i] = 1
        count++
      } else if (w <= 0 && this.moved(v - lo[i]!) && lo[i]! < darkMax) {
        way[i] = 1
        hi[i] = v
        up[i] = 1
        count++
      } else {
        if (v > hi[i]!) hi[i] = v
        if (v < lo[i]!) lo[i] = v
      }
    }
    return count
  }
}

// A summed-area table, for counting marked pixels in any field.
function summed(bits: Uint8Array, w: number, h: number, out: Int32Array) {
  const W = w + 1
  for (let x = 0; x <= w; x++) out[x] = 0
  for (let y = 0; y < h; y++) {
    let row = 0
    out[(y + 1) * W] = 0
    for (let x = 0; x < w; x++) {
      row += bits[y * w + x]!
      out[(y + 1) * W + x + 1] = out[y * W + x + 1]! + row
    }
  }
}

function within(sat: Int32Array, w: number, f: Field) {
  const W = w + 1
  return sat[(f.y + f.h) * W + f.x + f.w]! - sat[f.y * W + f.x + f.w]! - sat[(f.y + f.h) * W + f.x]! + sat[f.y * W + f.x]!
}

// A field's transitions, consecutive ones the same way kept once, so each kept one after the first opposes the last.
class FieldLog {
  times: number[] = []
  last = 0

  add(way: 1 | -1, t: number) {
    if (way === this.last) return
    this.last = way
    this.times.push(t)
  }

  // Both ways in one capture: the way that opposes the last first, so the two make a pair.
  addBoth(t: number) {
    const first = this.last === 1 ? -1 : 1
    this.add(first, t)
    this.add(first === 1 ? -1 : 1, t)
  }

  // The most transitions in any window of `ms`, and where that window starts.
  worst(ms: number) {
    let best = 0
    let from = 0
    let i = 0
    for (let j = 0; j < this.times.length; j++) {
      while (this.times[j]! - this.times[i]! >= ms) i++
      if (j - i + 1 > best) {
        best = j - i + 1
        from = this.times[i]!
      }
    }
    return { count: best, from }
  }
}

export type FieldReport = Field & { flashes: number; from: number; red: number; redFrom: number }
export type FlashReport = { pass: boolean; captures: number; fields: FieldReport[]; worst: FieldReport }

export class FlashCheck {
  private readonly fields: Field[]
  private readonly lum: Transitions
  private readonly red: Transitions
  private readonly general: FieldLog[]
  private readonly reds: FieldLog[]
  private readonly values: Float32Array
  private readonly sat: Int32Array
  private captures = 0
  private best = 0

  constructor(
    private readonly width: number,
    private readonly height: number,
  ) {
    const n = width * height
    this.fields = fieldsOf(width, height)
    this.lum = new Transitions(n, LIMITS.step, LIMITS.darkMax, false)
    this.red = new Transitions(n, LIMITS.redStep, Infinity, true)
    this.general = this.fields.map(() => new FieldLog())
    this.reds = this.fields.map(() => new FieldLog())
    this.values = new Float32Array(n)
    this.sat = new Int32Array((width + 1) * (height + 1))
  }

  // Adds one capture at page time `t` (ms). True when it makes the worst second so far worse.
  push(rgba: Uint8Array, t: number): boolean {
    const n = this.width * this.height
    for (let i = 0; i < n; i++) this.values[i] = luminance(rgba[i * 4]!, rgba[i * 4 + 1]!, rgba[i * 4 + 2]!)
    const moved = this.lum.update(this.values)
    for (let i = 0; i < n; i++) this.values[i] = redness(rgba[i * 4]!, rgba[i * 4 + 1]!, rgba[i * 4 + 2]!)
    const redMoved = this.red.update(this.values)
    this.captures++
    if (moved) this.mark(this.lum, this.general, t)
    if (redMoved) this.mark(this.red, this.reds, t)
    const worst = this.worstCount()
    if (worst > this.best) {
      this.best = worst
      return true
    }
    return false
  }

  private mark(tr: Transitions, logs: FieldLog[], t: number) {
    const ups = this.share(tr.up)
    const downs = this.share(tr.down)
    this.fields.forEach((f, i) => {
      const area = f.w * f.h
      const up = ups[i]! > LIMITS.share * area
      const down = downs[i]! > LIMITS.share * area
      if (up && down) logs[i]!.addBoth(t)
      else if (up) logs[i]!.add(1, t)
      else if (down) logs[i]!.add(-1, t)
    })
  }

  private share(bits: Uint8Array) {
    summed(bits, this.width, this.height, this.sat)
    return this.fields.map((f) => within(this.sat, this.width, f))
  }

  private worstCount() {
    let worst = 0
    for (const logs of [this.general, this.reds]) for (const l of logs) worst = Math.max(worst, l.worst(LIMITS.windowMs).count)
    return worst
  }

  report(): FlashReport {
    const fields = this.fields.map((f, i) => {
      const g = this.general[i]!.worst(LIMITS.windowMs)
      const r = this.reds[i]!.worst(LIMITS.windowMs)
      return { ...f, flashes: Math.floor(g.count / 2), from: g.from, red: Math.floor(r.count / 2), redFrom: r.from }
    })
    const worst = fields.reduce((a, b) => (Math.max(b.flashes, b.red) > Math.max(a.flashes, a.red) ? b : a))
    const pass = fields.every((f) => f.flashes <= LIMITS.maxFlashes && f.red <= LIMITS.maxFlashes)
    return { pass, captures: this.captures, fields, worst }
  }
}
