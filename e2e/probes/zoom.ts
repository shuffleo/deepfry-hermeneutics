import type { CDPSession, Page, TestInfo } from "@playwright/test"
import sharp from "sharp"
import { dhashDistance, toGray, type Gray } from "../../scripts/media/image"
import type { View2D } from "../../src/model/geometry"
import { DEFAULTS } from "../../src/settings/file"
import { expect } from "../fixtures"
import { ENDS, imageBox, type Box } from "./loupe"

type Point = { x: number; y: number }

// What the probe's zoom page (public/probe/zoom.js) shows and prints.
export type ZoomProbeStep = { region: string; spot: Point; index: number; count: number }
export type ZoomProbeResult = {
  layout: string | null
  steps: { region: string; pinches: number; doubleTaps: number; spanningPinches: number; maxScale: number; zoomed: boolean; untried: string[] }[]
  pass: boolean
  error?: string
}
declare global {
  interface Window {
    __zoomProbe?: { done: boolean; result: ZoomProbeResult | null; step: ZoomProbeStep | null }
  }
}

// ZM7: the viewport meta every page keeps.
export const VIEWPORT = "width=device-width, initial-scale=1, viewport-fit=cover"

export const FIT: View2D = { scale: 1, x: 0, y: 0 }
export const ZOOM = {
  max: DEFAULTS["zoom.max"],
  doubleTap: DEFAULTS["zoom.doubleTap"],
  rubber: DEFAULTS["zoom.rubber"],
  animMs: DEFAULTS["zoom.animMs"],
  doubleTapMs: DEFAULTS["zoom.doubleTapMs"],
}

// ZM4: how far a pull of x shows past a limit, for a pull of dimension d.
export const rubberband = (x: number, d: number, c = ZOOM.rubber) => (1 - 1 / ((x * c) / d + 1)) * d

// ZM6: how far the frame's centre can move off the stage's centre at a scale, in frame units, before an edge shows.
export const panLimit = (scale: number) => (1 - 1 / scale) / 2

// A View2D, by its definition: the frame point at stage fraction u is 0.5 + pan + (u - 0.5) / scale.
export const frameAt = (b: Box, p: Point, v: View2D): Point => ({
  x: 0.5 + v.x + ((p.x - b.x) / b.width - 0.5) / v.scale,
  y: 0.5 + v.y + ((p.y - b.y) / b.height - 0.5) / v.scale,
})
// The view at a scale that puts frame point f under page point q.
export const viewAbout = (b: Box, q: Point, f: Point, scale: number): View2D => ({
  scale,
  x: f.x - 0.5 - ((q.x - b.x) / b.width - 0.5) / scale,
  y: f.y - 0.5 - ((q.y - b.y) / b.height - 0.5) / scale,
})
export const pageAt = (b: Box, f: Point, v: View2D): Point => ({
  x: b.x + b.width * (0.5 + (f.x - 0.5 - v.x) * v.scale),
  y: b.y + b.height * (0.5 + (f.y - 0.5 - v.y) * v.scale),
})

// What the engine drew the plane at, with the tier it sampled.
export const view = (page: Page) => page.evaluate(() => window.__hkEngine!.overlays().view)

export const isNear = (a: View2D, b: View2D, eps: number) => Math.abs(a.scale - b.scale) <= eps && Math.abs(a.x - b.x) <= eps && Math.abs(a.y - b.y) <= eps

// Polls until the plane is drawn at `want`; a miss reports the view it found.
export async function waitView(page: Page, want: View2D, eps = 2e-3, message?: string) {
  await expect
    .poll(
      async () => {
        const v = await view(page)
        return isNear(v, want, eps) ? true : { scale: v.scale, x: v.x, y: v.y }
      },
      { message, ...ENDS },
    )
    .toBe(true)
}

// Polls until three reads 300 ms apart agree, and returns the view: for a motion whose end the spec does not know.
// WebKit draws a few frames a second here, so reads any closer could all see the same stale frame.
export async function restingView(page: Page): Promise<View2D> {
  const reads: View2D[] = []
  await expect
    .poll(async () => {
      await page.waitForTimeout(300)
      reads.push(await view(page))
      const [a, b, c] = reads.slice(-3)
      return !!c && isNear(a!, b!, 1e-6) && isNear(b!, c, 1e-6)
    }, ENDS)
    .toBe(true)
  const v = reads.at(-1)!
  return { scale: v.scale, x: v.x, y: v.y }
}

// For the zoom specs, as a beforeEach: the touch zoom is for coarse pointers (ZM1).
export function touchProjects({ browserName }: { browserName: string }, info: TestInfo) {
  info.skip(!info.project.use.hasTouch, "the touch zoom is for touch screens (ZM1)")
  info.slow(browserName === "webkit", "WebKit draws the stage in software here, a few frames a second")
}

export type Touch = { kind: "down" | "move" | "up" | "cancel"; id: number } & Point
// The touches of one step go together; a number is a pause of that many ms.
export type Step = Touch[] | number

const STEP_MS = 8

// Synthetic touch pointers, as WebKit's iPhone and iPad profiles have no other way to put two fingers down. Each
// finger lands on what is under it and moves and lifts there, as a touch's implicit capture has it. The page spins
// to each step's time rather than waiting for timers, so the event times are what the steps say however slowly
// WebKit draws; the targets outlive the call, so a gesture can hold its fingers down across calls.
export async function touches(page: Page, steps: Step[], stepMs = STEP_MS) {
  await page.evaluate(
    ({ steps, stepMs }) => {
      const w = window as unknown as { __fingers?: Map<number, Element> }
      const fingers = (w.__fingers ??= new Map())
      let due = performance.now()
      const type = { down: "pointerdown", move: "pointermove", up: "pointerup", cancel: "pointercancel" } as const
      const spin = () => {
        while (performance.now() < due);
      }
      for (const [i, step] of steps.entries()) {
        if (typeof step === "number") {
          due += step
          spin()
          continue
        }
        if (i > 0 && typeof steps[i - 1] !== "number") due += stepMs
        spin()
        for (const t of step) {
          if (t.kind === "down") fingers.set(t.id, document.elementFromPoint(t.x, t.y) ?? document.body)
          const target = fingers.get(t.id) ?? document.body
          const lifted = t.kind === "up" || t.kind === "cancel"
          target.dispatchEvent(
            new PointerEvent(type[t.kind], {
              pointerId: t.id,
              pointerType: "touch",
              isPrimary: t.id === 1,
              clientX: t.x,
              clientY: t.y,
              width: 24,
              height: 24,
              pressure: lifted ? 0 : 0.5,
              buttons: lifted ? 0 : 1,
              bubbles: true,
              cancelable: true,
              composed: true,
            }),
          )
          if (lifted) fingers.delete(t.id)
        }
      }
    },
    { steps, stepMs },
  )
}

// WebKit reports pointers in whole pixels, so every profile gets whole pixels and a spec's expected values hold on all.
const at = (kind: Touch["kind"], id: number, p: Point): Touch => ({ kind, id, x: Math.round(p.x), y: Math.round(p.y) })
const lerp = (a: Point, b: Point, k: number): Point => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k })
const spread = (c: Point, d: number): [Point, Point] => [
  { x: c.x - d / 2, y: c.y },
  { x: c.x + d / 2, y: c.y },
]

// Two fingers either side of c, `from` px apart, spreading to `to` px apart while their midpoint moves by `by`.
export function pinch(c: Point, from: number, to: number, o: { steps?: number; by?: Point; down?: boolean; lift?: boolean } = {}): Step[] {
  const { steps = 12, by = { x: 0, y: 0 }, down = true, lift = true } = o
  const end = { x: c.x + by.x, y: c.y + by.y }
  const out: Step[] = []
  const [a0, b0] = spread(c, from)
  if (down) out.push([at("down", 1, a0), at("down", 2, b0)])
  for (let i = 1; i <= steps; i++) {
    const k = i / steps
    const [a, b] = spread(lerp(c, end, k), from + (to - from) * k)
    out.push([at("move", 1, a), at("move", 2, b)])
  }
  const [a1, b1] = spread(end, to)
  if (lift) out.push([at("up", 1, a1), at("up", 2, b1)])
  return out
}

// One finger from `from` to `to`.
export function drag(from: Point, to: Point, o: { steps?: number; id?: number; down?: boolean; lift?: boolean } = {}): Step[] {
  const { steps = 12, id = 1, down = true, lift = true } = o
  const out: Step[] = []
  if (down) out.push([at("down", id, from)])
  for (let i = 1; i <= steps; i++) out.push([at("move", id, lerp(from, to, i / steps))])
  if (lift) out.push([at("up", id, to)])
  return out
}

export const tap = (p: Point, id = 1): Step[] => [[at("down", id, p)], 40, [at("up", id, p)]]
export const doubleTap = (p: Point, gapMs = 120): Step[] => [...tap(p), gapMs, ...tap(p)]
export const finger = { down: (id: number, p: Point) => [at("down", id, p)], up: (id: number, p: Point) => [at("up", id, p)] }

// The same gestures as real touches through CDP, in Chromium, where the browser's own pinch and double-tap zoom take
// part: page zoom shows as window.visualViewport.scale.
export async function cdpTouches(cdp: CDPSession, steps: Step[], stepMs = 16) {
  const down = new Map<number, Point>()
  const points = () => [...down].map(([id, p]) => ({ id, x: p.x, y: p.y, radiusX: 12, radiusY: 12, force: 0.5 }))
  for (const step of steps) {
    if (typeof step === "number") {
      await new Promise((r) => setTimeout(r, step))
      continue
    }
    const started = step.some((t) => t.kind === "down")
    for (const t of step) {
      if (t.kind === "up" || t.kind === "cancel") down.delete(t.id)
      else down.set(t.id, { x: t.x, y: t.y })
    }
    const type = started ? "touchStart" : down.size === 0 ? "touchEnd" : "touchMove"
    await cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : points() })
    await new Promise((r) => setTimeout(r, stepMs))
  }
}

export const pageScale = (page: Page) => page.evaluate(() => window.visualViewport?.scale ?? 1)

// The stage canvas, which is the frame at fit, and the whole pixel nearest its centre.
export async function stageBox(page: Page) {
  const b = await imageBox(page)
  return { b, c: { x: Math.round(b.x + b.width / 2), y: Math.round(b.y + b.height / 2) } }
}

// The whole pixel at a share of the frame at fit.
export const onFrame = (b: Box, u: Point): Point => ({ x: Math.round(b.x + u.x * b.width), y: Math.round(b.y + u.y * b.height) })

// The stage on screen against the part of the zoom tier a view shows, scaled to the same size.
export async function zoomedDistance(shot: Buffer, zoomFile: string, native: { w: number; h: number }, aspect: number, v: View2D): Promise<number> {
  const screenAspect = 3 / 4
  const visibleW = native.w * Math.min(1, screenAspect / aspect)
  const visibleH = native.h * Math.min(1, aspect / screenAspect)
  const w = visibleW / v.scale
  const h = visibleH / v.scale
  const crop = await sharp(zoomFile)
    .extract({ left: Math.round(native.w / 2 + v.x * visibleW - w / 2), top: Math.round(native.h / 2 + v.y * visibleH - h / 2), width: Math.round(w), height: Math.round(h) })
    .toBuffer()
  return dhashDistance(await gray(shot), await gray(crop))
}

async function gray(input: Buffer): Promise<Gray> {
  const { data, info } = await sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  return toGray(data, info.width, info.height)
}
