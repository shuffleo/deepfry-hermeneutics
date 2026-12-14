import { describe, expect, it } from "vitest"
import { hkTransitions } from "./fixtures"
import { hold, type HoldGesture } from "./hold"
import { inspect, type Inspect } from "./inspect"
import { loupe, type Loupe, type LoupeConfig } from "./loupe"
import { INTRO_START, phase, skip, type Phase } from "./phase"
import { player, positionOf, type PlayerConfig, type PlayerState } from "./player"
import { skim, type Skim, type SkimConfig } from "./skim"
import { buildTimeline } from "./timeline"
import { ms, round } from "./types"

const tl = buildTimeline(hkTransitions)
const cfg: PlayerConfig = {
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

  it("settles with resume: true when a frame is tapped during play", () => {
    const s = player(playing, { type: "TAP", to: round(10), now: 4000 }, ctx)
    expect(s).toEqual({ tag: "settling", from: 3000, to: 27000, startedAt: 4000, durationMs: 280, resume: true })
    expect(player(s, { type: "TICK", now: 4280 }, ctx)).toEqual({ tag: "playing", from: 27000, startedAt: 4280 })
  })

  it("settles paused when the tap comes while paused", () => {
    const s = player({ tag: "paused", at: ms(0) }, { type: "TAP", to: round(2), now: 0 }, ctx)
    expect(s).toMatchObject({ tag: "settling", resume: false, durationMs: 210 })
    expect(player(s, { type: "TICK", now: 210 }, ctx)).toEqual({ tag: "paused", at: 3000 })
  })

  it("settles a drag on the nearest frame", () => {
    let s = player(playing, { type: "SCRUB_START", via: "drag", now: 2000 }, ctx)
    expect(s).toEqual({ tag: "scrubbing", at: 1000, via: "drag", resume: true })
    s = player(s, { type: "SCRUB_MOVE", at: ms(10_400) }, ctx)
    s = player(s, { type: "SCRUB_END", now: 3000 }, ctx)
    expect(s).toEqual({ tag: "settling", from: 10_400, to: 9000, startedAt: 3000, durationMs: 150, resume: true })
  })

  it("stops on the last frame and restarts from frame 1", () => {
    const ended = player(playing, { type: "TICK", now: 1000 + 147_000 }, ctx)
    expect(ended).toEqual({ tag: "ended" })
    expect(player(ended, { type: "PLAY", now: 5 }, ctx)).toEqual({ tag: "playing", from: 0, startedAt: 5 })
  })

  it("ramps the shuttle and lands on the next frame in its direction", () => {
    let s = player({ tag: "paused", at: ms(0) }, { type: "SHUTTLE_START", dir: 1, now: 0 }, ctx)
    s = player(s, { type: "TICK", now: 1500 }, ctx)
    expect(s.tag === "shuttling" && s.rate).toBe(8)
    const at = positionOf(s, 1500, ctx)
    expect(at).toBeGreaterThan(1500 * 2)
    s = player(s, { type: "SHUTTLE_END", now: 1500 }, ctx)
    expect(s).toMatchObject({ tag: "settling", resume: false })
    expect(s.tag === "settling" && s.to % 3000).toBe(0)
    expect(s.tag === "settling" && s.to > at).toBe(true)
  })

  it("retargets a tap during a scrub from where the scrub has reached", () => {
    const first = player({ tag: "paused", at: ms(0) }, { type: "TAP", to: round(11), now: 0 }, ctx)
    expect(first).toMatchObject({ tag: "settling", to: 30_000, durationMs: 300 })
    const reached = positionOf(first, 150, ctx)
    const second = player(first, { type: "TAP", to: round(3), now: 150 }, ctx)
    expect(second).toMatchObject({ tag: "settling", from: reached, to: 6000, startedAt: 150, resume: false })

    const dragging = player(player(playing, { type: "SCRUB_START", via: "drag", now: 2000 }, ctx), { type: "SCRUB_MOVE", at: ms(40_000) }, ctx)
    expect(player(dragging, { type: "TAP", to: round(2), now: 2100 }, ctx)).toMatchObject({ tag: "settling", from: 40_000, to: 3000, resume: true })
  })

  it("settles a wheel or reel scrub on the nearest frame when the scroll goes idle", () => {
    for (const via of ["wheel", "reel"] as const) {
      let s = player({ tag: "paused", at: ms(9000) }, { type: "SCRUB_START", via, now: 0 }, ctx)
      s = player(s, { type: "SCRUB_MOVE", at: ms(10_600) }, ctx)
      expect(player(s, { type: "SCRUB_END", now: 500 }, ctx)).toEqual({ tag: "settling", from: 10_600, to: 12_000, startedAt: 500, durationMs: 150, resume: false })
    }
  })

  it("lands at once when the scrub already rests on a frame, as a snapped reel does", () => {
    let s = player(playing, { type: "SCRUB_START", via: "reel", now: 2000 }, ctx)
    s = player(s, { type: "SCRUB_MOVE", at: ms(21_000) }, ctx)
    expect(player(s, { type: "SCRUB_END", now: 2500 }, ctx)).toEqual({ tag: "playing", from: 21_000, startedAt: 2500 })
    const paused = player({ tag: "paused", at: ms(21_000) }, { type: "SCRUB_START", via: "reel", now: 0 }, ctx)
    expect(player(paused, { type: "SCRUB_END", now: 100 }, ctx)).toEqual({ tag: "paused", at: 21_000 })
  })

  it("cuts to the tapped frame with no scrub tween under reduced motion", () => {
    const reduced = { tl, cfg: { ...cfg, reducedMotion: true } }
    expect(player({ tag: "paused", at: ms(0) }, { type: "TAP", to: round(37), now: 10 }, reduced)).toEqual({ tag: "paused", at: 108_000 })
    expect(player(playing, { type: "TAP", to: round(37), now: 4000 }, reduced)).toEqual({ tag: "playing", from: 108_000, startedAt: 4000 })
  })

  it("commits a skim position and settles it on the nearest frame, keeping playback running", () => {
    expect(player({ tag: "paused", at: ms(0) }, { type: "SEEK", at: ms(10_400), now: 500 }, ctx)).toEqual({
      tag: "settling",
      from: 10_400,
      to: 9000,
      startedAt: 500,
      durationMs: 150,
      resume: false,
    })
    expect(player(playing, { type: "SEEK", at: ms(10_400), now: 2000 }, ctx)).toMatchObject({ tag: "settling", from: 10_400, resume: true })
  })

  it("plays from a given position, as Space does from the skimmer", () => {
    for (const s of [{ tag: "paused", at: ms(0) }, { tag: "ended" }, playing] satisfies PlayerState[])
      expect(player(s, { type: "PLAY", at: ms(10_400), now: 7000 }, ctx)).toEqual({ tag: "playing", from: 10_400, startedAt: 7000 })
    expect(player({ tag: "paused", at: ms(0) }, { type: "PLAY", at: tl.total, now: 7000 }, ctx)).toEqual({ tag: "playing", from: 0, startedAt: 7000 })
  })

  it("eases a settle along the tap curve", () => {
    const s: PlayerState = { tag: "settling", from: ms(0), to: ms(1000), startedAt: 0, durationMs: 100, resume: false }
    expect(positionOf(s, 50, ctx)).toBeCloseTo(500, 0)
    expect(positionOf(s, 10, ctx)).toBeLessThan(100)
  })
})

describe("Phase", () => {
  const editor: Phase = { tag: "editor", panel: "notes", aboutOpen: false, playedThrough: false }
  const starts: Phase[] = [
    ...(["typing", "ready", "sending", "developing"] as const).flatMap((step) => [
      { tag: "intro", round: round(1), step, auto: false } as const,
      { tag: "intro", round: round(9), step, auto: true } as const,
    ]),
    { tag: "outro", variant: "stack-grid", step: "running" },
    { tag: "outro", variant: "crt-off", step: "awaiting-tap" },
  ]

  it("lands in the editor at 0 from every intro and outro step, once", () => {
    for (const start of starts) {
      const once = skip({ phase: start, player: { tag: "playing", from: ms(9000), startedAt: 0 } })
      expect(once).toEqual({ phase: editor, player: { tag: "paused", at: 0 } })
      expect(skip(once)).toBe(once)
      expect(phase(once.phase, { type: "SKIP" }, { rounds: 50, variant: "stack-grid" })).toBe(once.phase)
    }
  })

  it("keeps the first two sends manual", () => {
    const opts = { rounds: 50, variant: "stack-grid" } as const
    let p: Phase = INTRO_START
    const autos: boolean[] = []
    for (let i = 0; i < 4; i++) {
      for (const type of ["TYPED", "SEND", "SENT", "DEVELOPED"] as const) p = phase(p, { type }, opts)
      autos.push(p.tag === "intro" && p.auto)
    }
    expect(autos).toEqual([false, true, true, true])
  })

  it("moves from the last round to the outro and from a tap to the editor", () => {
    const opts = { rounds: 2, variant: "mahjong" } as const
    let p: Phase = { tag: "intro", round: round(2), step: "developing", auto: false }
    p = phase(p, { type: "DEVELOPED" }, opts)
    expect(p).toEqual({ tag: "outro", variant: "mahjong", step: "running" })
    p = phase(phase(p, { type: "OUTRO_DONE" }, opts), { type: "TAP" }, opts)
    expect(p).toEqual(editor)
    expect(phase(p, { type: "ENDED" }, opts)).toEqual({ ...editor, playedThrough: true })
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

  it("moves to another row and toggles off on the same one", () => {
    expect(inspect(note, { type: "STAT", label: "neon-sign" })).toEqual({ tag: "stat", label: "neon-sign" })
    expect(inspect(note, { type: "NOTE", id: "n001" })).toEqual({ tag: "none" })
  })

  it("keeps a stat inspection through steps", () => {
    const stat: Inspect = { tag: "stat", label: "neon-sign" }
    expect(inspect(stat, { type: "STEP" })).toBe(stat)
  })
})
