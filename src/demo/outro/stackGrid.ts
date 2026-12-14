import type { gsap } from "gsap"
import { seeded } from "@/motion/typing"
import { spreadDelays, stackOf, stackOrder, stackSize, type Size, type View } from "@/motion/outro/gather"
import type { Box, Group, Plane, Rect } from "@/motion/outro/layer"
import type { DemoSettings } from "../settings"

export type StackGridParams = ReturnType<typeof stackGridParams>
export type GridBox = Box & { cell: { x: number; y: number; w: number; h: number } }
export type Landing = { round: number; key: number | "stage"; rect: Rect; behind: boolean }
export type Moment = "gather" | "grid" | "cluster" | "rest" | "deal" | "landed"

export type StackGrid = {
  gsap: typeof gsap
  params: StackGridParams
  view: View
  // The images' width over height.
  aspect: number
  // Plane i flies to landing i: frame 01's copy for the stage first, then frames 01 to 50. Each starts on its landing.
  planes: Plane[]
  landings: Landing[]
  radii: number[]
  group: Group
  moment(m: Moment): void
  landed(plane: number): void
}

export function stackGridParams(s: Readonly<DemoSettings>) {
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

// Frame 01 lands on the stage, and each frame on its tile. A frame without a tile, as with the page wheel, lands
// stacked behind frame 01 on the stage.
export function landings(frames: number, stage: Rect, tiles: ReadonlyMap<number, Rect>): Landing[] {
  const out: Landing[] = [{ round: 1, key: "stage", rect: stage, behind: false }]
  for (let round = 1; round <= frames; round++) {
    const tile = tiles.get(round)
    out.push({ round, key: round, rect: tile ?? stage, behind: !tile })
  }
  return out
}

// The index into the frames that plane i shows: frame 01 twice, for the stage and for its tile, then one plane each.
export const frameOf = (plane: number) => Math.max(plane - 1, 0)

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

const zOf = (o: StackGrid, plane: number) => (plane === 0 ? o.planes.length + 1 : o.planes.length - plane)

function boxes(o: StackGrid) {
  const p = o.params
  const frames = o.planes.length - 1
  const size = stackSize(o.view, o.aspect)
  return {
    p,
    stack: stackOf(stackOrder(frames, p.seed), o.view, size, p.seed),
    grid: gridOf(frames, o.view, size, p),
    cluster: clusterOf(frames, o.view, size, p),
  }
}

const place = (b: Box) => ({ x: b.x, y: b.y, w: b.w, h: b.h, rot: b.rot })

// OT8 stack-grid: the images gather into the outro's stack, spread into a loose grid, and close into a cluster that
// breathes until the tap; then they deal out, frame 01 first, onto the stage and the tiles.
export const stackGrid = {
  gather(o: StackGrid): GSAPTimeline {
    const { p, stack, grid, cluster } = boxes(o)
    const delays = spreadDelays(o.planes.length - 1, p).map((d) => d / 1000)
    const gather = p.clusterMs / 1000
    const tl = o.gsap.timeline({ onStart: () => o.moment("gather") })
    o.planes.forEach((plane, i) => (plane.z = zOf(o, i)))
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

  deal(o: StackGrid): GSAPTimeline {
    const { p } = boxes(o)
    const delays = spreadDelays(o.planes.length - 1, p).map((d) => d / 1000)
    const deal = p.dealMs / 1000
    const tl = o.gsap.timeline({ onStart: () => o.moment("deal") })
    tl.to(o.group, { scale: 1, duration: 0.2, ease: "power1.out" }, 0)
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
