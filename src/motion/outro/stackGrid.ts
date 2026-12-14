import { gsap } from "gsap"
import { seeded } from "@/motion/typing"
import type { Settings } from "@/settings/registry"
import type { Box, Outro, Plane, Variant } from "./variants"

type View = { width: number; height: number }
type Size = { w: number; h: number }
export type StackGridParams = ReturnType<typeof stackGridParams>
export type GridBox = Box & { cell: { x: number; y: number; w: number; h: number } }

export function stackGridParams(s: Settings) {
  return {
    columns: s["outro.stack-grid.columns"],
    scatter: s["outro.stack-grid.scatter"],
    rotation: s["outro.stack-grid.rotation"],
    seed: s["outro.stack-grid.seed"],
    gridMs: s["outro.stack-grid.gridMs"],
    clusterMs: s["outro.stack-grid.clusterMs"],
    dealMs: s["outro.stack-grid.dealMs"],
    spread: s["outro.stack-grid.spread"],
    spreadEase: s["outro.stack-grid.spreadEase"],
  }
}

// OT7: each image's delay in ms, frame 01 first at 0 and the last at `spread`. The ease spaces the gaps, so no two are
// the same and the images never move as a uniform wave.
export function spreadDelays(n: number, p: Pick<StackGridParams, "spread" | "spreadEase">): number[] {
  const at = gsap.utils.distribute({ amount: p.spread, from: 0, ease: p.spreadEase })
  const targets = Array.from({ length: n })
  return targets.map((_, i) => at(i, targets[i], targets))
}

// The stack's image: as tall as half the viewport allows, and never wider than most of it.
export function stackSize(view: View, aspect: number): Size {
  const h = Math.min(view.height * 0.46, (view.width * 0.7) / aspect)
  return { w: h * aspect, h }
}

const STACK_STEP = 1.5

export function stackOf(n: number, view: View, size: Size): Box[] {
  return Array.from({ length: n }, (_, i) => ({
    x: view.width / 2,
    y: view.height / 2 + Math.min(i, 12) * STACK_STEP,
    w: size.w,
    h: size.h,
    rot: 0,
    z: n - i,
  }))
}

export function gridOf(n: number, view: View, size: Size, p: StackGridParams): GridBox[] {
  const aspect = size.w / size.h
  const margin = Math.min(view.width, view.height) * 0.06
  const rows = Math.ceil(n / p.columns)
  const cw = (view.width - 2 * margin) / p.columns
  const ch = (view.height - 2 * margin) / rows
  const h = Math.min(ch * 0.86, (cw * 0.86) / aspect)
  const random = seeded(p.seed)
  const jitter = () => random() * 2 - 1
  return Array.from({ length: n }, (_, i) => {
    const cell = { x: margin + cw * ((i % p.columns) + 0.5), y: margin + ch * (Math.floor(i / p.columns) + 0.5), w: cw, h: ch }
    const dx = (jitter() * cw * p.scatter) / 100
    const dy = (jitter() * ch * p.scatter) / 100
    return { x: cell.x + dx, y: cell.y + dy, w: h * aspect, h, rot: jitter() * p.rotation, z: n - i, cell }
  })
}

export function clusterOf(n: number, view: View, size: Size, p: StackGridParams): Box[] {
  const w = size.w * 0.6
  const h = size.h * 0.6
  const random = seeded(p.seed + 1)
  return Array.from({ length: n }, (_, i) => {
    if (i === 0) return { x: view.width / 2, y: view.height / 2, w, h, rot: 0, z: n }
    const angle = random() * Math.PI * 2
    const reach = Math.sqrt(random()) * 0.22
    return {
      x: view.width / 2 + Math.cos(angle) * reach * w,
      y: view.height / 2 + Math.sin(angle) * reach * h,
      w,
      h,
      rot: (random() * 2 - 1) * p.rotation * 0.6,
      z: n - i,
    }
  })
}

// Plane i shows frame max(i - 1, 0) + 1: the stage's copy of frame 01 rides on top of frame 01's own.
const frameOf = (plane: number) => Math.max(plane - 1, 0)
const zOf = (o: Outro, plane: number) => (plane === 0 ? o.planes.length + 1 : o.planes.length - plane)

function boxes(o: Outro) {
  const p = stackGridParams(o.settings)
  const frames = o.planes.length - 1
  const size = stackSize(o.view, o.aspect)
  return { p, frames, stack: stackOf(frames, o.view, size), grid: gridOf(frames, o.view, size, p), cluster: clusterOf(frames, o.view, size, p) }
}

const place = (b: Box) => ({ x: b.x, y: b.y, w: b.w, h: b.h, rot: b.rot })

// OT6 stack-grid: the images gather into a stack, spread into a loose grid, and close into a cluster that breathes until
// the tap; then they deal out, frame 01 first, onto the stage and the tiles.
export const stackGrid: Variant = {
  gather(o) {
    const { p, stack, grid, cluster } = boxes(o)
    const delays = spreadDelays(o.planes.length - 1, p).map((d) => d / 1000)
    const gather = p.clusterMs / 1000
    const tl = o.gsap.timeline({ onStart: () => o.moment("gather") })
    o.planes.forEach((plane: Plane, i) => (plane.z = zOf(o, i)))
    tl.to(o.chrome, { opacity: 0, duration: gather * 0.6, ease: "power1.out" }, 0)
    o.planes.forEach((plane, i) => {
      tl.to(plane, { ...place(stack[frameOf(i)]!), radius: 12, duration: gather, ease: "power2.inOut" }, 0)
      tl.to(plane, { blur: 0.55, duration: gather / 2, ease: "sine.in", yoyo: true, repeat: 1 }, 0)
    })
    const grid0 = gather + 0.2
    tl.call(() => o.moment("grid"), [], grid0)
    o.planes.forEach((plane, i) => {
      const at = grid0 + delays[frameOf(i)]!
      tl.to(plane, { ...place(grid[frameOf(i)]!), radius: 6, duration: p.gridMs / 1000, ease: "power2.inOut" }, at)
    })
    const cluster0 = grid0 + (p.gridMs + p.spread) / 1000 + 0.35
    tl.call(() => o.moment("cluster"), [], cluster0)
    o.planes.forEach((plane, i) => {
      const at = cluster0 + delays[frameOf(i)]!
      tl.to(plane, { ...place(cluster[frameOf(i)]!), radius: 10, duration: p.clusterMs / 1000, ease: "power2.inOut" }, at)
    })
    tl.call(() => o.moment("rest"))
    return tl
  },

  deal(o) {
    const { p } = boxes(o)
    const delays = spreadDelays(o.planes.length - 1, p).map((d) => d / 1000)
    const deal = p.dealMs / 1000
    const tl = o.gsap.timeline({ onStart: () => o.moment("deal") })
    tl.to(o.group, { scale: 1, duration: 0.2, ease: "power1.out" }, 0)
    tl.to(o.editor, { opacity: 1, duration: deal * 0.6, ease: "power1.inOut" }, 0)
    o.planes.forEach((plane, i) => {
      const { rect, behind } = o.landings[i]!
      if (behind) plane.z = 0
      tl.to(
        plane,
        {
          x: rect.x + rect.width / 2,
          y: rect.y + rect.height / 2,
          w: rect.width,
          h: rect.height,
          rot: 0,
          radius: o.radii[i]!,
          duration: deal,
          ease: "power3.inOut",
          onComplete: () => o.landed(i),
        },
        delays[frameOf(i)]!,
      )
    })
    return tl
  },
}
