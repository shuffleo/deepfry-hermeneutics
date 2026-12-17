import { describe, expect, it } from "vitest"
import { DEFAULTS } from "../settings/file.ts"
import { hkTimeline } from "./fixtures"
import { hold, type HoldGesture } from "./hold"
import { inspect, type Inspect } from "./inspect"
import { loupe, type Loupe, type LoupeConfig } from "./loupe"
import { INTRO_START, phase, skip, type Phase, type PhaseEvent } from "./phase"
import { player, positionOf, retime, type PlayerConfig, type PlayerState } from "./player"
import { skim, type Skim, type SkimConfig } from "./skim"
import { anchorAt, buildTimeline, startOf } from "./timeline"
import { ms, round } from "./types"

// The analyzer's player: frames held play.frameMs apart, and a tap seeks.
const tl = hkTimeline
const cfg: PlayerConfig = {
  tap: "seek",
  tapBaseMs: 200,
  tapPerFrameMs: 10,
  tapMaxMs: 700,
  tapEase: [0.45, 0, 0.55, 1],
  settleMs: 150,
  resume: true,
  loop: false,
  minRate: 2,
  maxRate: 8,
  rampMs: 1500,
  release: "next",
  reducedMotion: false,
}
const ctx = { tl, cfg }
// The demo timelines' player, on 3 s frames: a tap races through the frames between and settles.
const demoTl = buildTimeline(50, 3000)
const demo = { tl: demoTl, cfg: { ...cfg, tap: "race" as const } }

describe("HoldGesture", () => {
  const holdCfg = { holdMs: 500 }
  const press = (now: number) => hold({ tag: "idle" }, { type: "PRESS", dir: 1, via: "key", now }, holdCfg).state

  it("turns a press 1 ms short of hold.ms into a step", () => {
    const r = hold(press(1000), { type: "RELEASE", now: 1499 }, holdCfg)
    expect(r.state).toEqual({ tag: "idle" })
    expect(r.emit).toEqual([{ type: "STEP", dir: 1 }])
  })

  it("turns a press 1 ms over hold.ms into a shuttle", () => {
    const short = hold(press(1000), { type: "TICK", now: 1499 }, holdCfg)
    expect(short.emit).toEqual([])
    const over = hold(press(1000), { type: "TICK", now: 1501 }, holdCfg)
    expect(over.state).toEqual({ tag: "shuttling", dir: 1, via: "key" })
    expect(over.emit).toEqual([{ type: "SHUTTLE_START", dir: 1 }])
    expect(hold(over.state, { type: "RELEASE", now: 2000 }, holdCfg).emit).toEqual([{ type: "SHUTTLE_END" }])
  })

  it("still shuttles when the release arrives before any tick", () => {
    expect(hold(press(1000), { type: "RELEASE", now: 1501 }, holdCfg).emit).toEqual([
      { type: "SHUTTLE_START", dir: 1 },
      { type: "SHUTTLE_END" },
    ])
  })

  it("ignores key repeats while pressed", () => {
    const s = press(1000)
    expect(hold(s, { type: "PRESS", dir: 1, via: "key", now: 1030 }, holdCfg).state).toBe(s)
  })

  it("drops a press on cancel without stepping", () => {
    const r = hold(press(1000), { type: "CANCEL" }, holdCfg)
    expect(r).toEqual({ state: { tag: "idle" } satisfies HoldGesture, emit: [] })
  })
})

describe("PlayerState", () => {
  const playing: PlayerState = { tag: "playing", from: ms(0), startedAt: 1000 }

  it("starts paused at 0 when media is ready", () => {
    expect(player({ tag: "loading" }, { type: "READY" }, ctx)).toEqual({ tag: "paused", at: 0 })
  })

  it("holds each frame for play.frameMs and stops on the last frame, then restarts from frame 1", () => {
    expect(DEFAULTS["play.frameMs"]).toBe(1000)
    const at = (now: number) => positionOf(playing, now, ctx)
    expect(anchorAt(tl, at(1000 + 999))).toEqual({ round: 1, pos: 0.999 })
    expect(anchorAt(tl, at(1000 + 1000))).toEqual({ round: 2, pos: 0 })
    const ended = player(playing, { type: "TICK", now: 1000 + tl.total }, ctx)
    expect(ended).toEqual({ tag: "ended" })
    expect(player(ended, { type: "PLAY", now: 5 }, ctx)).toEqual({ tag: "playing", from: 0, startedAt: 5 })
  })

  it("seeks a tapped page at once, paused or playing on from it (TL3)", () => {
    expect(player({ tag: "paused", at: ms(0) }, { type: "TAP", to: round(37), now: 10 }, ctx)).toEqual({ tag: "paused", at: startOf(tl, 37) })
    expect(player(playing, { type: "TAP", to: round(37), now: 4000 }, ctx)).toEqual({ tag: "playing", from: startOf(tl, 37), startedAt: 4000 })
    expect(player(playing, { type: "TAP", to: round(50), now: 4000 }, ctx)).toEqual({ tag: "paused", at: tl.total })
  })

  it("seeks a note's anchor between frames, as a note at R07+0.50 asks", () => {
    expect(player({ tag: "paused", at: ms(0) }, { type: "TAP", to: round(7), pos: 0.5, now: 0 }, ctx)).toEqual({ tag: "paused", at: startOf(tl, 7) + 500 })
  })

  it("plays from a given position", () => {
    for (const s of [{ tag: "paused", at: ms(0) }, { tag: "ended" }, playing] satisfies PlayerState[])
      expect(player(s, { type: "PLAY", at: ms(10_400), now: 7000 }, ctx)).toEqual({ tag: "playing", from: 10_400, startedAt: 7000 })
    expect(player({ tag: "paused", at: ms(0) }, { type: "PLAY", at: tl.total, now: 7000 }, ctx)).toEqual({ tag: "playing", from: 0, startedAt: 7000 })
  })
})

// TR7: play.frameMs moves under the player and the playhead keeps its frame.
describe("retime", () => {
  const slow = buildTimeline(50, 2000)

  it("keeps a paused or scrubbing playhead on the same anchor", () => {
    expect(retime({ tag: "paused", at: ms(startOf(tl, 10) + 250) }, 0, ctx, slow)).toEqual({ tag: "paused", at: startOf(slow, 10) + 500 })
    expect(retime({ tag: "scrubbing", at: ms(startOf(tl, 3)), via: "drag", resume: true }, 0, ctx, slow)).toMatchObject({ at: startOf(slow, 3) })
  })

  it("carries playback on from the anchor on screen, at the new pace", () => {
    const s = retime({ tag: "playing", from: ms(0), startedAt: 0 }, 4500, ctx, slow)
    expect(s).toEqual({ tag: "playing", from: startOf(slow, 5) + 1000, startedAt: 4500 })
    expect(anchorAt(slow, positionOf(s, 4500 + 1000, { tl: slow, cfg })).round).toBe(6)
  })

  it("moves a shuttle and a settle with it, and leaves the ends alone", () => {
    const shuttle: PlayerState = { tag: "shuttling", at: ms(startOf(tl, 20)), dir: 1, rate: 2, resume: false, since: 0, last: 0 }
    expect(retime(shuttle, 0, ctx, slow)).toMatchObject({ at: startOf(slow, 20), since: 0, last: 0 })
    const settling: PlayerState = { tag: "settling", from: ms(startOf(tl, 2)), to: ms(startOf(tl, 4)), startedAt: 0, durationMs: 100, resume: false }
    expect(retime(settling, 0, ctx, slow)).toMatchObject({ from: startOf(slow, 2), to: startOf(slow, 4) })
    expect(retime({ tag: "ended" }, 0, ctx, slow)).toEqual({ tag: "ended" })
  })
})

// The demo strip and reel (TL7) keep the fast scrub and the settle.
describe("PlayerState, demo timelines", () => {
  const playing: PlayerState = { tag: "playing", from: ms(0), startedAt: 1000 }

  it("settles with resume: true when a frame is tapped during play", () => {
    const s = player(playing, { type: "TAP", to: round(10), now: 4000 }, demo)
    expect(s).toEqual({ tag: "settling", from: 3000, to: 27000, startedAt: 4000, durationMs: 280, resume: true })
    expect(player(s, { type: "TICK", now: 4280 }, demo)).toEqual({ tag: "playing", from: 27000, startedAt: 4280 })
  })

  it("settles paused when the tap comes while paused", () => {
    const s = player({ tag: "paused", at: ms(0) }, { type: "TAP", to: round(2), now: 0 }, demo)
    expect(s).toMatchObject({ tag: "settling", resume: false, durationMs: 210 })
    expect(player(s, { type: "TICK", now: 210 }, demo)).toEqual({ tag: "paused", at: 3000 })
  })

  it("settles a drag on the nearest frame", () => {
    let s = player(playing, { type: "SCRUB_START", via: "drag", now: 2000 }, demo)
    expect(s).toEqual({ tag: "scrubbing", at: 1000, via: "drag", resume: true })
    s = player(s, { type: "SCRUB_MOVE", at: ms(10_400) }, demo)
    s = player(s, { type: "SCRUB_END", now: 3000 }, demo)
    expect(s).toEqual({ tag: "settling", from: 10_400, to: 9000, startedAt: 3000, durationMs: 150, resume: true })
  })

  it("retargets a tap during a scrub from where the scrub has reached", () => {
    const first = player({ tag: "paused", at: ms(0) }, { type: "TAP", to: round(11), now: 0 }, demo)
    expect(first).toMatchObject({ tag: "settling", to: 30_000, durationMs: 300 })
    const reached = positionOf(first, 150, demo)
    const second = player(first, { type: "TAP", to: round(3), now: 150 }, demo)
    expect(second).toMatchObject({ tag: "settling", from: reached, to: 6000, startedAt: 150, resume: false })

    const dragging = player(player(playing, { type: "SCRUB_START", via: "drag", now: 2000 }, demo), { type: "SCRUB_MOVE", at: ms(40_000) }, demo)
    expect(player(dragging, { type: "TAP", to: round(2), now: 2100 }, demo)).toMatchObject({ tag: "settling", from: 40_000, to: 3000, resume: true })
  })

  it("settles a wheel or reel scrub on the nearest frame when the scroll goes idle", () => {
    for (const via of ["wheel", "reel"] as const) {
      let s = player({ tag: "paused", at: ms(9000) }, { type: "SCRUB_START", via, now: 0 }, demo)
      s = player(s, { type: "SCRUB_MOVE", at: ms(10_600) }, demo)
      expect(player(s, { type: "SCRUB_END", now: 500 }, demo)).toEqual({ tag: "settling", from: 10_600, to: 12_000, startedAt: 500, durationMs: 150, resume: false })
    }
  })

  it("lands at once when the scrub already rests on a frame, as a snapped reel does", () => {
    let s = player(playing, { type: "SCRUB_START", via: "reel", now: 2000 }, demo)
    s = player(s, { type: "SCRUB_MOVE", at: ms(21_000) }, demo)
    expect(player(s, { type: "SCRUB_END", now: 2500 }, demo)).toEqual({ tag: "playing", from: 21_000, startedAt: 2500 })
    const paused = player({ tag: "paused", at: ms(21_000) }, { type: "SCRUB_START", via: "reel", now: 0 }, demo)
    expect(player(paused, { type: "SCRUB_END", now: 100 }, demo)).toEqual({ tag: "paused", at: 21_000 })
  })

  it("cuts to the tapped frame with no scrub tween under reduced motion", () => {
    const reduced = { tl: demoTl, cfg: { ...demo.cfg, reducedMotion: true } }
    expect(player({ tag: "paused", at: ms(0) }, { type: "TAP", to: round(37), now: 10 }, reduced)).toEqual({ tag: "paused", at: 108_000 })
    expect(player(playing, { type: "TAP", to: round(37), now: 4000 }, reduced)).toEqual({ tag: "playing", from: 108_000, startedAt: 4000 })
  })

  it("fast-scrubs to an anchor between frames, as a note at R07+0.50 asks", () => {
    const s = player({ tag: "paused", at: ms(0) }, { type: "TAP", to: round(7), pos: 0.5, now: 0 }, demo)
    expect(s).toEqual({ tag: "settling", from: 0, to: 19_500, startedAt: 0, durationMs: 265, resume: false })
    expect(player(s, { type: "TICK", now: 265 }, demo)).toEqual({ tag: "paused", at: 19_500 })
  })

  it("commits a skim position and settles it on the nearest frame, keeping playback running", () => {
    expect(player({ tag: "paused", at: ms(0) }, { type: "SEEK", at: ms(10_400), now: 500 }, demo)).toEqual({
      tag: "settling",
      from: 10_400,
      to: 9000,
      startedAt: 500,
      durationMs: 150,
      resume: false,
    })
    expect(player(playing, { type: "SEEK", at: ms(10_400), now: 2000 }, demo)).toMatchObject({ tag: "settling", from: 10_400, resume: true })
  })

  it("eases a settle along the tap curve", () => {
    const s: PlayerState = { tag: "settling", from: ms(0), to: ms(1000), startedAt: 0, durationMs: 100, resume: false }
    expect(positionOf(s, 50, demo)).toBeCloseTo(500, 0)
    expect(positionOf(s, 10, demo)).toBeLessThan(100)
  })

  it("steps on from where a fast scrub is heading", () => {
    const racing = player({ tag: "paused", at: ms(0) }, { type: "TAP", to: round(11), now: 0 }, demo)
    expect(player(racing, { type: "STEP", dir: 1, now: 50 }, demo)).toEqual({ tag: "paused", at: startOf(demoTl, 12) })
  })
})

describe("STEP", () => {
  const step = (s: PlayerState, dir: 1 | -1, now = 0) => player(s, { type: "STEP", dir, now }, ctx)

  it("goes from partway through frame 04's hold to frame 05 forward and frame 04 back", () => {
    const mid: PlayerState = { tag: "paused", at: ms((startOf(tl, 4) + startOf(tl, 5)) / 2) }
    expect(step(mid, 1)).toEqual({ tag: "paused", at: startOf(tl, 5) })
    expect(step(mid, -1)).toEqual({ tag: "paused", at: startOf(tl, 4) })
  })

  it("goes from a frame to its neighbours and holds on the first and last frames", () => {
    const on7: PlayerState = { tag: "paused", at: startOf(tl, 7) }
    expect(step(on7, 1)).toEqual({ tag: "paused", at: startOf(tl, 8) })
    expect(step(on7, -1)).toEqual({ tag: "paused", at: startOf(tl, 6) })
    expect(step({ tag: "paused", at: ms(0) }, -1)).toEqual({ tag: "paused", at: 0 })
    expect(step({ tag: "paused", at: tl.total }, 1)).toEqual({ tag: "paused", at: tl.total })
    expect(step({ tag: "ended" }, -1)).toEqual({ tag: "paused", at: startOf(tl, 49) })
  })

  it("keeps playback running from the frame it lands on", () => {
    const playing: PlayerState = { tag: "playing", from: ms(0), startedAt: 1000 }
    expect(step(playing, 1, 5500)).toEqual({ tag: "playing", from: startOf(tl, 6), startedAt: 5500 })
  })
})

// TR3, TR4: a long press on an arrow or a wheel key.
describe("SHUTTLE", () => {
  const start = (at: number, dir: 1 | -1, c = ctx) => player({ tag: "paused", at: ms(at) }, { type: "SHUTTLE_START", dir, now: 0 }, c)
  const tick = (s: PlayerState, now: number, c = ctx) => player(s, { type: "TICK", now }, c)

  it("ramps from shuttle.minRate to shuttle.maxRate over shuttle.rampMs, then holds the top rate", () => {
    let s = start(30_000, 1)
    expect(s).toMatchObject({ tag: "shuttling", rate: cfg.minRate })
    s = tick(s, cfg.rampMs / 2)
    expect(s).toMatchObject({ rate: (cfg.minRate + cfg.maxRate) / 2 })
    s = tick(s, cfg.rampMs)
    expect(s).toMatchObject({ rate: cfg.maxRate })
    // The media covered is the area under the ramp: the mean rate times the ramp, then the top rate.
    expect(positionOf(s, cfg.rampMs, ctx)).toBeCloseTo(30_000 + ((cfg.minRate + cfg.maxRate) / 2) * cfg.rampMs, 6)
    s = tick(s, cfg.rampMs + 1000)
    expect(s).toMatchObject({ rate: cfg.maxRate })
    expect(positionOf(s, cfg.rampMs + 1000, ctx)).toBeCloseTo(30_000 + ((cfg.minRate + cfg.maxRate) / 2) * cfg.rampMs + cfg.maxRate * 1000, 6)
  })

  it("runs backwards at the same rates", () => {
    const s = tick(start(40_000, -1), cfg.rampMs)
    expect(positionOf(s, cfg.rampMs, ctx)).toBeCloseTo(40_000 - ((cfg.minRate + cfg.maxRate) / 2) * cfg.rampMs, 6)
  })

  it("clamps at both ends and lands on the end frame there", () => {
    const back = tick(start(startOf(tl, 2), -1), 5000)
    expect(positionOf(back, 5000, ctx)).toBe(0)
    expect(player(back, { type: "SHUTTLE_END", now: 5000 }, ctx)).toEqual({ tag: "paused", at: 0 })

    const on = tick(start(startOf(tl, 49), 1), 5000)
    expect(positionOf(on, 5000, ctx)).toBe(tl.total)
    expect(player(on, { type: "SHUTTLE_END", now: 5000 }, ctx)).toEqual({ tag: "paused", at: tl.total })
  })

  it("lands at once on the next frame in the direction of travel, or the nearest with shuttle.release nearest", () => {
    // 200 ms into the ramp covers about half a frame's hold.
    const now = 200
    const fwd = tick(start(startOf(tl, 10), 1), now)
    const fwdAt = positionOf(fwd, now, ctx)
    expect(anchorAt(tl, fwdAt).round).toBe(10)
    expect(anchorAt(tl, fwdAt).pos).toBeLessThan(0.5)
    expect(player(fwd, { type: "SHUTTLE_END", now }, ctx)).toEqual({ tag: "paused", at: startOf(tl, 11) })
    const back = tick(start(startOf(tl, 10), -1), now)
    expect(anchorAt(tl, positionOf(back, now, ctx)).round).toBe(9)
    expect(player(back, { type: "SHUTTLE_END", now }, ctx)).toEqual({ tag: "paused", at: startOf(tl, 9) })

    const nearest = { tl, cfg: { ...cfg, release: "nearest" as const } }
    for (const dir of [1, -1] as const) {
      const s = tick(start(startOf(tl, 10), dir, nearest), now, nearest)
      expect(player(s, { type: "SHUTTLE_END", now }, nearest)).toEqual({ tag: "paused", at: startOf(tl, 10) })
    }
  })

  it("lands and keeps playing when playback was running as the hold began", () => {
    const playing: PlayerState = { tag: "playing", from: ms(0), startedAt: 0 }
    let s = player(playing, { type: "SHUTTLE_START", dir: 1, now: 1000 }, ctx)
    expect(s).toMatchObject({ tag: "shuttling", at: 1000, resume: true })
    const at = positionOf(s, 1500, ctx)
    s = player(s, { type: "SHUTTLE_END", now: 1500 }, ctx)
    expect(s).toEqual({ tag: "playing", from: startOf(tl, anchorAt(tl, at).round + 1), startedAt: 1500 })
  })
})

describe("Phase", () => {
  const editor: Phase = { tag: "editor", panel: "notes", aboutOpen: false, playedThrough: false }
  const starts: Phase[] = [
    ...(["typing", "ready", "sending", "developing"] as const).flatMap((step) => [
      { tag: "intro", round: round(1), step, auto: false } as const,
      { tag: "intro", round: round(9), step, auto: true } as const,
    ]),
    ...(["gathering", "resting", "panning"] as const).map((step) => ({ tag: "outro", step }) as const),
  ]

  it("lands in the editor at 0 from every intro and outro step, once", () => {
    for (const start of starts) {
      const once = skip({ phase: start, player: { tag: "playing", from: ms(9000), startedAt: 0 } })
      expect(once).toEqual({ phase: editor, player: { tag: "paused", at: 0 } })
      expect(skip(once)).toBe(once)
      expect(phase(once.phase, { type: "SKIP" }, { rounds: 50 })).toBe(once.phase)
    }
  })

  it("keeps the first two sends manual", () => {
    const opts = { rounds: 50 } as const
    let p: Phase = INTRO_START
    const autos: boolean[] = []
    for (let i = 0; i < 4; i++) {
      for (const type of ["TYPED", "SEND", "SENT", "DEVELOPED"] as const) p = phase(p, { type }, opts)
      autos.push(p.tag === "intro" && p.auto)
    }
    expect(autos).toEqual([false, true, true, true])
  })

  it("runs gathering, resting, panning and the editor once each, in that order", () => {
    const opts = { rounds: 2 } as const
    let p: Phase = { tag: "intro", round: round(2), step: "developing", auto: false }
    const seen: string[] = []
    const events: PhaseEvent[] = [{ type: "DEVELOPED" }, { type: "FINISH_INTRO" }, { type: "OUTRO_DONE" }, { type: "TAP" }, { type: "LANDED" }]
    for (const e of events) {
      for (let i = 0; i < 3; i++) {
        const next = phase(p, e, opts)
        if (next !== p) seen.push(next.tag === "outro" ? next.step : next.tag)
        p = next
      }
    }
    expect(seen).toEqual(["intro", "gathering", "resting", "panning", "editor"])
    expect(p).toEqual(editor)
    expect(phase(p, { type: "ENDED" }, opts)).toEqual({ ...editor, playedThrough: true })
  })

  it("moves from the outro to the editor once, whichever step it lands from", () => {
    const opts = { rounds: 50 } as const
    const late: PhaseEvent[] = [{ type: "LANDED" }, { type: "TAP" }, { type: "OUTRO_DONE" }, { type: "DEVELOPED" }, { type: "SENT" }]
    for (const step of ["gathering", "panning"] as const) {
      const landed = phase({ tag: "outro", step }, { type: "LANDED" }, opts)
      expect(landed, step).toEqual(editor)
      for (const e of late) expect(phase(landed, e, opts), `${step}, then ${e.type}`).toBe(landed)
    }
    const resting: Phase = { tag: "outro", step: "resting" }
    expect(phase(resting, { type: "LANDED" }, opts), "the stack waits for its tap").toBe(resting)
    const panning: Phase = { tag: "outro", step: "panning" }
    expect(phase(panning, { type: "TAP" }, opts)).toBe(panning)
    expect(phase({ tag: "outro", step: "gathering" }, { type: "TAP" }, opts), "no pan before the stack rests").toEqual({ tag: "outro", step: "gathering" })
  })

  it("sends four prompts, scrolls, then types and sends the last prompt before holding its output", () => {
    const opts = { rounds: 50 } as const
    let p: Phase = { tag: "intro", round: round(3), step: "typing", auto: true }
    for (const r of [3, 4, 5, 6]) {
      expect(p).toEqual({ tag: "intro", round: r, step: "typing", auto: true })
      for (const type of ["TYPED", "SEND", "SENT", "DEVELOPED"] as const) p = phase(p, { type }, opts)
    }
    expect(p).toEqual({ tag: "intro", round: 7, step: "scrolling", auto: true })
    expect(phase(p, { type: "SEND" }, opts)).toBe(p)
    expect(phase(p, { type: "FINISH_INTRO" }, opts)).toBe(p)
    p = phase(p, { type: "SCROLLED" }, opts)
    expect(p).toEqual({ tag: "intro", round: 50, step: "typing", auto: true })
    for (const type of ["TYPED", "SEND", "SENT", "DEVELOPED"] as const) p = phase(p, { type }, opts)
    expect(p).toEqual({ tag: "intro", round: 50, step: "holding", auto: true })
    expect(phase(p, { type: "DEVELOPED" }, opts)).toBe(p)
    expect(phase(p, { type: "FINISH_INTRO" }, opts)).toEqual({ tag: "outro", step: "gathering" })
  })
})

describe("Skim", () => {
  const skimCfg: SkimConfig = { enabled: true, leave: "fade", leaveMs: 120, whilePlaying: "preview" }

  it("follows the pointer and fades back on leave", () => {
    let s: Skim = skim({ tag: "off" }, { type: "MOVE", at: ms(500) }, skimCfg, false)
    expect(s).toEqual({ tag: "on", at: 500 })
    s = skim(s, { type: "LEAVE", now: 10 }, skimCfg, false)
    expect(s).toEqual({ tag: "leaving", from: 500, startedAt: 10 })
    expect(skim(s, { type: "TICK", now: 129 }, skimCfg, false).tag).toBe("leaving")
    expect(skim(s, { type: "TICK", now: 130 }, skimCfg, false)).toEqual({ tag: "off" })
  })

  it("cuts on leave and stays off during play when asked to", () => {
    const on: Skim = { tag: "on", at: ms(1) }
    expect(skim(on, { type: "LEAVE", now: 0 }, { ...skimCfg, leave: "cut" }, false)).toEqual({ tag: "off" })
    expect(skim({ tag: "off" }, { type: "MOVE", at: ms(1) }, { ...skimCfg, whilePlaying: "off" }, true)).toEqual({ tag: "off" })
    expect(skim({ tag: "off" }, { type: "MOVE", at: ms(1) }, { ...skimCfg, enabled: false }, false)).toEqual({ tag: "off" })
  })
})

describe("Loupe", () => {
  // A 3:4 portrait frame, so a step of 1% of its width is 0.75% of its height.
  const loupeCfg: LoupeConfig = { radius: 0.16, radiusMin: 0.06, radiusMax: 0.4, zoom: 2.5, zoomMax: 8, exp: 35, keyStep: 0.01, keyStepShift: 0.1, aspect: 3 / 4 }
  const hidden: Loupe = { tag: "hidden" }
  const centre = (s: Loupe) => (s.tag === "shown" ? [s.area.x, s.area.y] : null)

  it("shows at a click, keeps its centre on the image and clamps size and zoom", () => {
    let s = loupe(hidden, { type: "SHOW_AT", x: 0.3, y: 0.4 }, loupeCfg)
    expect(s).toEqual({ tag: "shown", area: { x: 0.3, y: 0.4, r: 0.16, zoom: 2.5 }, exp: 35, by: "user", dragging: false })
    s = loupe(s, { type: "NUDGE", dx: -2, dy: 5 }, loupeCfg)
    expect(s.tag === "shown" && [s.area.x, s.area.y]).toEqual([0, 1])
    s = loupe(s, { type: "RESIZE", r: 0.9 }, loupeCfg)
    s = loupe(s, { type: "ZOOM", zoom: 20 }, loupeCfg)
    expect(s.tag === "shown" && [s.area.r, s.area.zoom]).toEqual([0.4, 8])
  })

  it("returns to the user's loupe after a note borrows it", () => {
    const mine = loupe(hidden, { type: "SHOW_AT", x: 0.2, y: 0.2 }, loupeCfg)
    const area = { x: 0.7, y: 0.6, r: 0.2, zoom: 3 }
    const borrowed = loupe(mine, { type: "NOTE_SHOW", note: "n003", area }, loupeCfg)
    expect(borrowed).toMatchObject({ tag: "shown", area, by: { note: "n003" } })
    expect(loupe(borrowed, { type: "NOTE_CLEAR" }, loupeCfg)).toEqual(mine)
    const fromHidden = loupe(hidden, { type: "NOTE_SHOW", note: "n003", area }, loupeCfg)
    expect(loupe(fromHidden, { type: "NOTE_CLEAR" }, loupeCfg)).toEqual(hidden)
  })

  it("toggles in at the centre the first time and where it last stood after that", () => {
    const first = loupe(hidden, { type: "TOGGLE" }, loupeCfg)
    expect(first).toEqual({ tag: "shown", area: { x: 0.5, y: 0.5, r: 0.16, zoom: 2.5 }, exp: 35, by: "user", dragging: false })
    let s = loupe(first, { type: "SHOW_AT", x: 0.2, y: 0.7 }, loupeCfg)
    s = loupe(s, { type: "ZOOM", zoom: 4 }, loupeCfg)
    s = loupe(s, { type: "EXP", exp: 12 }, loupeCfg)
    const off = loupe(s, { type: "TOGGLE" }, loupeCfg)
    expect(off.tag).toBe("hidden")
    expect(loupe(off, { type: "TOGGLE" }, loupeCfg)).toEqual(s)
    expect(loupe(off, { type: "SHOW_AT", x: 0.9, y: 0.1 }, loupeCfg)).toMatchObject({ area: { x: 0.9, y: 0.1, r: 0.16, zoom: 4 }, exp: 12 })
  })

  it("moves with a drag only between its start and end, and keeps the drop point", () => {
    const shown = loupe(hidden, { type: "SHOW_AT", x: 0.5, y: 0.5 }, loupeCfg)
    expect(loupe(shown, { type: "DRAG_MOVE", x: 0.1, y: 0.1 }, loupeCfg)).toEqual(shown)
    let s = loupe(shown, { type: "DRAG_START" }, loupeCfg)
    s = loupe(s, { type: "DRAG_MOVE", x: 0.3, y: 0.25 }, loupeCfg)
    s = loupe(s, { type: "DRAG_MOVE", x: 1.4, y: -0.2 }, loupeCfg)
    s = loupe(s, { type: "DRAG_END" }, loupeCfg)
    expect(s).toMatchObject({ area: { x: 1, y: 0 }, dragging: false })
    expect(loupe(s, { type: "DRAG_MOVE", x: 0.5, y: 0.5 }, loupeCfg)).toEqual(s)
  })

  it("steps by 1% of the frame width from the arrows and 10% with Shift, on both axes", () => {
    const shown = loupe(hidden, { type: "SHOW_AT", x: 0.5, y: 0.5 }, loupeCfg)
    const right = loupe(shown, { type: "STEP", dx: 1, dy: 0, shift: false }, loupeCfg)
    expect(centre(right)![0]).toBeCloseTo(0.51, 10)
    const down = loupe(shown, { type: "STEP", dx: 0, dy: 1, shift: false }, loupeCfg)
    expect(centre(down)![1]).toBeCloseTo(0.5 + 0.01 * (3 / 4), 10)
    const bigLeft = loupe(shown, { type: "STEP", dx: -1, dy: 0, shift: true }, loupeCfg)
    expect(centre(bigLeft)![0]).toBeCloseTo(0.4, 10)
    const bigUp = loupe(shown, { type: "STEP", dx: 0, dy: -1, shift: true }, loupeCfg)
    expect(centre(bigUp)![1]).toBeCloseTo(0.5 - 0.1 * (3 / 4), 10)
    let edge = shown
    for (let i = 0; i < 8; i++) edge = loupe(edge, { type: "STEP", dx: 1, dy: 1, shift: true }, loupeCfg)
    expect(centre(edge)).toEqual([1, 1])
    expect(loupe(hidden, { type: "STEP", dx: 1, dy: 0, shift: false }, loupeCfg)).toEqual(hidden)
  })

  it("keeps zoom between 1 and its maximum and the radius between its limits", () => {
    const shown = loupe(hidden, { type: "SHOW_AT", x: 0.5, y: 0.5 }, loupeCfg)
    expect(loupe(shown, { type: "ZOOM", zoom: 0.2 }, loupeCfg)).toMatchObject({ area: { zoom: 1 } })
    expect(loupe(shown, { type: "ZOOM", zoom: 9 }, loupeCfg)).toMatchObject({ area: { zoom: 8 } })
    expect(loupe(shown, { type: "RESIZE", r: 0.01 }, loupeCfg)).toMatchObject({ area: { r: 0.06 } })
    expect(loupe(shown, { type: "RESIZE", r: 0.25 }, loupeCfg)).toMatchObject({ area: { r: 0.25 } })
    expect(loupe(shown, { type: "EXP", exp: 0 }, loupeCfg)).toMatchObject({ exp: 1 })
    expect(loupe(shown, { type: "EXP", exp: 400 }, loupeCfg)).toMatchObject({ exp: 100 })
  })

  it("hides on Esc, or hands a note's loupe back to what the user had", () => {
    const mine = loupe(hidden, { type: "SHOW_AT", x: 0.2, y: 0.2 }, loupeCfg)
    expect(loupe(mine, { type: "ESC" }, loupeCfg).tag).toBe("hidden")
    const area = { x: 0.3, y: 0.6, r: 0.2, zoom: 3 }
    expect(loupe(loupe(mine, { type: "NOTE_SHOW", note: "n008", area }, loupeCfg), { type: "ESC" }, loupeCfg)).toEqual(mine)
    expect(loupe(loupe(hidden, { type: "NOTE_SHOW", note: "n008", area }, loupeCfg), { type: "ESC" }, loupeCfg)).toEqual(hidden)
    expect(loupe(hidden, { type: "ESC" }, loupeCfg)).toEqual(hidden)
  })

  it("lets a second note take over from the first and still hands back the user's loupe", () => {
    const mine = loupe(hidden, { type: "SHOW_AT", x: 0.2, y: 0.2 }, loupeCfg)
    const a = loupe(mine, { type: "NOTE_SHOW", note: "n003", area: { x: 0.5, y: 0.35, r: 0.16, zoom: 2.5 } }, loupeCfg)
    const b = loupe(a, { type: "NOTE_SHOW", note: "n008", area: { x: 0.3, y: 0.6, r: 0.2, zoom: 3 } }, loupeCfg)
    expect(b).toMatchObject({ by: { note: "n008" }, before: mine })
    expect(loupe(b, { type: "NOTE_CLEAR" }, loupeCfg)).toEqual(mine)
  })

  it("hides a borrowed loupe entirely from the key, keeping the user's last spot", () => {
    const mine = loupe(hidden, { type: "SHOW_AT", x: 0.2, y: 0.3 }, loupeCfg)
    const borrowed = loupe(mine, { type: "NOTE_SHOW", note: "n003", area: { x: 0.5, y: 0.35, r: 0.16, zoom: 2.5 } }, loupeCfg)
    const off = loupe(borrowed, { type: "TOGGLE" }, loupeCfg)
    expect(off.tag).toBe("hidden")
    expect(centre(loupe(off, { type: "TOGGLE" }, loupeCfg))).toEqual([0.2, 0.3])
  })
})

describe("Inspect", () => {
  const note: Inspect = { tag: "note", id: "n001" }

  it("clears on play, on Esc and when the playhead leaves the note", () => {
    expect(inspect(note, { type: "PLAY" })).toEqual({ tag: "none" })
    expect(inspect(note, { type: "ESC" })).toEqual({ tag: "none" })
    expect(inspect(note, { type: "LEFT_NOTE", id: "n001" })).toEqual({ tag: "none" })
    expect(inspect(note, { type: "LEFT_NOTE", id: "n002" })).toBe(note)
  })

  it("moves to another finding and toggles off on the same one", () => {
    expect(inspect(note, { type: "NOTE", id: "n002" })).toEqual({ tag: "note", id: "n002" })
    expect(inspect(note, { type: "NOTE", id: "n001" })).toEqual({ tag: "none" })
  })

  it("keeps a finding's inspection through steps", () => {
    expect(inspect(note, { type: "STEP" })).toBe(note)
  })
})
