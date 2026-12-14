import type { IProjectConfig } from "@theatre/core"
import committed from "./theatre-state.json" with { type: "json" }

export const EASES = ["none", "power1.out", "power2.out", "power3.out", "power1.inOut", "power2.inOut", "sine.inOut", "expo.out"] as const
export type Ease = (typeof EASES)[number]

// A turn of the conversation: the sent prompt's move from the composer into the thread, which carries the thread
// with it, and the develop's sweep down the image under a soft edge `bandShare` of its height.
export type Turn = { sendMs: number; sendEase: Ease; revealEase: Ease; bandShare: number }

// The Theatre object's defaults. theatre-state.json, exported from the studio, overrides them.
export const TURN: Turn = { sendMs: 420, sendEase: "power3.out", revealEase: "power1.inOut", bandShare: 0.18 }

// IN8's speed ramp, keyed by round on the sheet's sequence, whose positions are rounds: the beat from an auto round's
// prompt being ready to its send, which IN12 floors, and its develop's length. Held flat: the hold after round 50
// develops, the auto-tap's press on Send, and the round counter's flip.
export type Ramp = { intervalMs: number; revealMs: number; holdMs: number; pressMs: number; flipMs: number }
export const RAMP: Ramp = { intervalMs: 500, revealMs: 700, holdMs: 600, pressMs: 140, flipMs: 160 }
const SEQUENCED = ["intervalMs", "revealMs"] as const satisfies readonly (keyof Ramp)[]

type Keyframe = { id: string; position: number; value: unknown; handles: readonly [number, number, number, number]; connectedRight: boolean; type?: "bezier" | "hold" }
type Track = { type: "BasicKeyframedTrack"; keyframes: readonly Keyframe[] }
type Sequence = {
  type: "PositionalSequence"
  length: number
  subUnitsPerUnit: number
  tracksByObject: Record<string, { trackIdByPropPath: Record<string, string>; trackData: Record<string, Track> }>
}
// The part of a studio export this file reads.
export type TheatreState = {
  sheetsById: { Intro: { staticOverrides: { byObject: Record<string, Record<string, unknown>> }; sequence?: Sequence } }
  definitionVersion: string
  revisionHistory: unknown[]
}

const state = committed as unknown as TheatreState

// Rounds 1 and 2 read the committed state as is, so they never wait for @theatre/core.
export function staticTurn(): Turn {
  return { ...TURN, ...(state.sheetsById.Intro.staticOverrides.byObject.turn as Partial<Turn>) }
}

// Theatre's keyframe curve: a unit bezier from the left keyframe's right handle to the right one's left handle, solved
// for x as its core solves it (timing-function's UnitBezier).
function bezier(p1x: number, p1y: number, p2x: number, p2y: number, x: number) {
  const cx = 3 * p1x
  const bx = 3 * (p2x - p1x) - cx
  const ax = 1 - cx - bx
  const cy = 3 * p1y
  const by = 3 * (p2y - p1y) - cy
  const ay = 1 - cy - by
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx
  const eps = 1e-6
  let t = x
  for (let i = 0; i < 8; i++) {
    const err = sx(t) - x
    if (Math.abs(err) < eps) return ((ay * t + by) * t + cy) * t
    const d = dx(t)
    if (Math.abs(d) < eps) break
    t -= err / d
  }
  let lo = 0
  let hi = 1
  t = x
  if (t < lo) t = lo
  if (t > hi) t = hi
  while (lo < hi) {
    const v = sx(t)
    if (Math.abs(v - x) < eps) break
    if (x > v) lo = t
    else hi = t
    t = (hi - lo) * 0.5 + lo
  }
  return ((ay * t + by) * t + cy) * t
}

// A numeric track's value at a position, as Theatre's core reads it.
function valueAt(track: Track, at: number): number | undefined {
  const kfs = track.keyframes
  if (!kfs.length) return undefined
  if (at < kfs[0]!.position) return kfs[0]!.value as number
  for (let i = 0; i < kfs.length; i++) {
    const left = kfs[i]!
    const right = kfs[i + 1]
    if (!right || at < right.position) {
      if (!right || !left.connectedRight || left.type === "hold") return left.value as number
      const x = (at - left.position) / (right.position - left.position)
      const p = bezier(left.handles[2], left.handles[3], right.handles[0], right.handles[1], x)
      return (left.value as number) + ((right.value as number) - (left.value as number)) * p
    }
  }
  return kfs.at(-1)!.value as number
}

// The ramp at a round, from a studio export: its keyframes where it has them, its static values, then RAMP's.
export function rampFrom(s: TheatreState): (round: number) => Ramp {
  const sheet = s.sheetsById.Intro
  const flat = { ...RAMP, ...(sheet.staticOverrides.byObject.ramp as Partial<Ramp> | undefined) }
  const tracks = sheet.sequence?.tracksByObject.ramp
  return (round) => {
    const out = { ...flat }
    for (const prop of SEQUENCED) {
      const id = tracks?.trackIdByPropPath[JSON.stringify([prop])]
      const track = id ? tracks!.trackData[id] : undefined
      const v = track && valueAt(track, round)
      if (v !== undefined) out[prop] = v
    }
    return out
  }
}

export const staticRamp = rampFrom(state)

export type IntroTheatre = { turn(): Turn; ramp(round: number): Ramp }

let loading: Promise<IntroTheatre> | undefined
let live: IntroTheatre | undefined

// The intro's Theatre project and sheet. The studio loads in `pnpm dev` only, before the project, so it can edit it.
export function loadTheatre(): Promise<IntroTheatre> {
  loading ??= (async () => {
    if (import.meta.env.DEV && import.meta.env.MODE !== "test") {
      const { default: studio } = await import("@theatre/studio")
      studio.initialize()
    }
    const { default: core } = await import("@theatre/core")
    const project = core.getProject("HK-Maxxing", { state: committed as IProjectConfig["state"] })
    const eases = Object.fromEntries(EASES.map((e) => [e, e])) as Record<Ease, Ease>
    const sheet = project.sheet("Intro")
    const turn = sheet.object("turn", {
      sendMs: core.types.number(TURN.sendMs, { range: [0, 2000] }),
      sendEase: core.types.stringLiteral(TURN.sendEase, eases),
      revealEase: core.types.stringLiteral(TURN.revealEase, eases),
      bandShare: core.types.number(TURN.bandShare, { range: [0, 0.5] }),
    })
    // IN12's floor clamps intervalMs where it is read, whatever the studio allows here.
    const ramp = sheet.object("ramp", {
      intervalMs: core.types.number(RAMP.intervalMs, { range: [167, 2000] }),
      revealMs: core.types.number(RAMP.revealMs, { range: [0, 3000] }),
      holdMs: core.types.number(RAMP.holdMs, { range: [0, 3000] }),
      pressMs: core.types.number(RAMP.pressMs, { range: [0, 500] }),
      flipMs: core.types.number(RAMP.flipMs, { range: [0, 500] }),
    })
    await project.ready
    live = {
      turn: () => ({ ...turn.value }),
      ramp: (round) => {
        sheet.sequence.position = round
        return { ...ramp.value }
      },
    }
    return live
  })()
  return loading
}

// The live values once Theatre has loaded, the committed ones until then.
export function turnNow(): Turn {
  return live?.turn() ?? staticTurn()
}

export function rampNow(round: number): Ramp {
  return live?.ramp(round) ?? staticRamp(round)
}
