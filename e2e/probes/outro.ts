import type { Page } from "@playwright/test"
import sharp from "sharp"
import type { OutroProbe } from "../../src/motion/outro/layer"
import type { Frame } from "../../src/model/types"

declare global {
  interface Window {
    __hkOutro?: OutroProbe
  }
}

export type Rect = { x: number; y: number; width: number; height: number }
export type Target = { round: number; kind: "stage" | "tile"; rect: Rect }

// The outro's layer and its tap, the native button over the stack and its label.
export function outro(page: Page) {
  return {
    canvas: page.locator('[data-part="outro-canvas"]'),
    tap: page.locator('button[data-part="outro-tap"]'),
    probe: () => page.evaluate(() => (window.__hkOutro ? { ...window.__hkOutro, landed: [...window.__hkOutro.landed] } : null)),
  }
}

export type Scenes = { height: number; intro: number | null; editor: number; editorOpacity: string; canvas: number; overflow: string }

// Where the pan has put each scene: the intro's top and the analyzer's top in viewport px, the viewport's height, and
// how many outro canvases are left.
export function scenesOf(page: Page): Promise<Scenes> {
  return page.evaluate(() => {
    const intro = document.querySelector('[data-part="intro"]')
    const editor = document.querySelector('[data-part="editor"]')!
    return {
      height: innerHeight,
      intro: intro ? intro.getBoundingClientRect().y : null,
      editor: editor.getBoundingClientRect().y,
      editorOpacity: getComputedStyle(editor).opacity,
      canvas: document.querySelectorAll('[data-part="outro-canvas"]').length,
      overflow: getComputedStyle(document.documentElement).overflowY,
    }
  })
}

// Where frame 01 lands, the stage's picture, and each tile that shows, in the editor's own layout.
export function targetsOf(page: Page): Promise<Target[]> {
  return page.evaluate(() => {
    const editor = document.querySelector('[data-part="editor"]')!
    const box = (el: Element) => {
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height }
    }
    const screen = editor.querySelector('[data-region="stage"] [data-kit="display-screen"]')!
    const tiles = [...editor.querySelectorAll<HTMLElement>("[data-tile]")].map((el) => ({ round: Number(el.dataset.round), kind: "tile" as const, rect: box(el) }))
    return [{ round: 1, kind: "stage" as const, rect: box(screen) }, ...tiles]
  })
}

// Whether a rectangle lies inside the viewport with some room, so a capture shows all of it.
export function inView(r: Rect, view: { width: number; height: number }, inset = 2) {
  return r.x >= inset && r.y >= inset && r.x + r.width <= view.width - inset && r.y + r.height <= view.height - inset && r.width >= 8 && r.height >= 8
}

export type Gray = { w: number; h: number; px: Float32Array }

// A PNG capture as 0–1 luma per CSS pixel.
export async function grayOf(png: Buffer): Promise<Gray> {
  const { data, info } = await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true })
  return { w: info.width, h: info.height, px: Float32Array.from(data, (v) => v / 255) }
}

// The part of a capture inside `r`, shrunk by `inset` on each side to keep clear of antialiased and rounded edges.
export function crop(g: Gray, r: Rect, inset = 3): Gray {
  const x0 = Math.ceil(r.x + inset)
  const y0 = Math.ceil(r.y + inset)
  const w = Math.max(1, Math.floor(r.width - 2 * inset))
  const h = Math.max(1, Math.floor(r.height - 2 * inset))
  const px = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[y * w + x] = g.px[(y0 + y) * g.w + x0 + x] ?? 0
  return { w, h, px }
}

export function spread(g: Gray) {
  let sum = 0
  for (const v of g.px) sum += v
  const mean = sum / g.px.length
  let sq = 0
  for (const v of g.px) sq += (v - mean) ** 2
  return Math.sqrt(sq / g.px.length)
}

// The frame as it should show in a rectangle of the given size, covering it as the tiles do.
export async function expected(page: Page, frame: Frame, size: { width: number; height: number }, inset = 3): Promise<Gray> {
  const bytes = await (await page.request.get(`/media/${frame.F_Src.mid}`)).body()
  const w = Math.round(size.width)
  const h = Math.round(size.height)
  const { data } = await sharp(bytes).resize(w, h, { fit: "cover" }).greyscale().raw().toBuffer({ resolveWithObject: true })
  const full = { w, h, px: Float32Array.from(data, (v) => v / 255) }
  return crop(full, { x: 0, y: 0, width: w, height: h }, inset)
}

// Mean absolute difference of two crops, resampled to the smaller one's grid.
export function difference(a: Gray, b: Gray) {
  const w = Math.min(a.w, b.w)
  const h = Math.min(a.h, b.h)
  let sum = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const pa = a.px[Math.floor((y * a.h) / h) * a.w + Math.floor((x * a.w) / w)]!
      const pb = b.px[Math.floor((y * b.h) / h) * b.w + Math.floor((x * b.w) / w)]!
      sum += Math.abs(pa - pb)
    }
  }
  return sum / (w * h)
}
