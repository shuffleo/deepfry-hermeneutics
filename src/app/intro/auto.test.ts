import { typingSchedule } from "@/motion/typing"
import { rampFrom, type TheatreState } from "@/motion/theatre"
import { autoTyping, Cadence, STILL_INTERVAL_MS, type CadenceConfig } from "./auto"

// A Theatre state as the studio exports it: intervalMs falls from 900 at round 3 to 100 at round 20, under IN12's
// floor, and revealMs holds at 800 to round 10, then steps to 300.
function kf(id: string, position: number, value: number, type?: "hold") {
  return { id, position, value, handles: [0.5, 1, 0.5, 0] as [number, number, number, number], connectedRight: true, ...(type ? { type } : {}) }
}
const FIXTURE: TheatreState = {
  sheetsById: {
    Intro: {
      staticOverrides: { byObject: { ramp: { holdMs: 600 } } },
      sequence: {
        type: "PositionalSequence",
        length: 50,
        subUnitsPerUnit: 1,
        tracksByObject: {
          ramp: {
            trackIdByPropPath: { '["intervalMs"]': "i", '["revealMs"]': "r" },
            trackData: {
              i: { type: "BasicKeyframedTrack", keyframes: [kf("a", 3, 900), kf("b", 20, 100)] },
              r: { type: "BasicKeyframedTrack", keyframes: [kf("c", 3, 800, "hold"), kf("d", 10, 300)] },
            },
          },
        },
      },
    },
  },
  definitionVersion: "0.4.0",
  revisionHistory: [],
}

const RAMP = rampFrom(FIXTURE)
const CONFIG: CadenceConfig = { first: 3, last: 50, minIntervalMs: 200, still: false, thinkMs: 0 }

// A clock the test moves by hand, and a Cadence on it. Its sends and reveals land in `log`. Unless told to wait, each
// image has decoded and Theatre has loaded from the start, each send's rise lands at once with the next prompt whole
// and ready, and each reveal shows its image after `loaderMs` of the round and ends its length after that.
function harness(config = CONFIG, o: { held?: number[]; noTheatre?: boolean; loaderMs?: (round: number) => number } = {}) {
  let now = 0
  let timers: { at: number; fn: () => void }[] = []
  const later = (ms: number, fn: () => void) => {
    const t = { at: now + ms, fn }
    timers.push(t)
    return () => {
      timers = timers.filter((x) => x !== t)
    }
  }
  const log = { sent: new Map<number, number>(), revealed: new Map<number, { at: number; ms: number }>(), shown: new Map<number, number>(), done: null as number | null }
  const cadence: Cadence = new Cadence(config, {
    now: () => now,
    later,
    ramp: RAMP,
    send: (r) => {
      log.sent.set(r, now)
      later(0, () => {
        if (r < config.last) cadence.ready(r + 1)
        cadence.sent(r)
      })
    },
    reveal: (r, ms) => {
      log.revealed.set(r, { at: now, ms })
      const loader = o.loaderMs?.(r) ?? 0
      later(loader, () => {
        log.shown.set(r, now)
        cadence.shown(r)
      })
      later(loader + ms, () => cadence.revealed(r))
    },
    done: () => (log.done = now),
  })
  if (!o.noTheatre) cadence.theatre()
  for (let r = config.first; r <= config.last; r++) if (!o.held?.includes(r)) cadence.decoded(r)
  cadence.ready(config.first)
  const run = (until: number) => {
    for (;;) {
      const next = timers.reduce<(typeof timers)[number] | undefined>((a, t) => (!a || t.at < a.at ? t : a), undefined)
      if (!next || next.at > until) break
      timers = timers.filter((t) => t !== next)
      now = next.at
      next.fn()
    }
    now = until
  }
  return { cadence, log, run, later }
}

const gaps = (sent: Map<number, number>) => [...sent].slice(1).map(([r, at]) => [r, at - sent.get(r - 1)!] as const)

describe("the automatic rounds' cadence", () => {
  it("reads each round's interval and reveal from a Theatre state, between and on its keyframes", () => {
    expect(RAMP(3)).toMatchObject({ intervalMs: 900, revealMs: 800 })
    expect(RAMP(20).intervalMs).toBe(100)
    expect(RAMP(50).intervalMs).toBe(100)
    const mid = RAMP(11.5).intervalMs
    expect(mid).toBeLessThan(900)
    expect(mid).toBeGreaterThan(100)
    expect(RAMP(9).revealMs, "a hold keyframe holds").toBe(800)
    expect(RAMP(10).revealMs).toBe(300)
    expect(RAMP(3).holdMs).toBe(600)
  })

  it("sends each round its interval after its prompt is ready, clamped to intro.minIntervalMs", () => {
    const h = harness()
    h.run(120_000)
    expect([...h.log.sent.keys()]).toEqual(Array.from({ length: 48 }, (_, i) => i + 3))
    expect(h.log.sent.get(3)).toBe(900)
    for (const [r, gap] of gaps(h.log.sent)) {
      expect(gap, `round ${r}`).toBe(Math.max(CONFIG.minIntervalMs, Math.round(RAMP(r).intervalMs)))
      expect(gap).toBeGreaterThanOrEqual(CONFIG.minIntervalMs)
    }
  })

  it("never starts a reveal before its image decodes, and holds the next send until it starts", () => {
    const h = harness(CONFIG, { held: [12] })
    h.later(20_000, () => h.cadence.decoded(12))
    h.run(120_000)
    expect(h.log.sent.get(12)!, "round 12 sends once its image decodes").toBeGreaterThanOrEqual(20_000)
    expect(h.log.revealed.get(12)!.at).toBeGreaterThanOrEqual(20_000)
    expect(h.log.sent.get(13)!).toBeGreaterThanOrEqual(h.log.revealed.get(12)!.at)
    for (const [r, { at }] of h.log.revealed) expect(at, `round ${r}`).toBeGreaterThanOrEqual(h.log.sent.get(r)!)
    expect(h.log.done).not.toBeNull()
  })

  it("holds round 3 until Theatre's core has loaded", () => {
    const h = harness(CONFIG, { noTheatre: true })
    h.run(5000)
    expect(h.log.sent.size).toBe(0)
    h.cadence.theatre()
    h.run(5000)
    expect(h.log.sent.get(3)).toBe(5000)
  })

  it("reveals each round with its Theatre length once its send lands", () => {
    const h = harness()
    h.run(120_000)
    for (let r = 3; r <= 50; r++) expect(h.log.revealed.get(r)!.ms, `round ${r}`).toBe(Math.round(RAMP(r).revealMs))
  })

  it("ends after the last round develops and Theatre's hold", () => {
    const h = harness()
    h.run(120_000)
    const last = h.log.revealed.get(50)!
    expect(h.log.done).toBe(last.at + last.ms + RAMP(50).holdMs)
  })

  it("holds each send until the round before shows its image, so a typed round's loader keeps the images in order", () => {
    const loaderMs = 280
    const h = harness({ ...CONFIG, thinkMs: 200 }, { loaderMs: (r) => (r <= 6 ? loaderMs : 0) })
    h.run(120_000)
    expect(h.log.shown.size).toBe(48)
    for (let r = 4; r <= 50; r++) {
      expect(h.log.sent.get(r)!, `round ${r} waits for round ${r - 1}'s image`).toBeGreaterThanOrEqual(h.log.shown.get(r - 1)!)
      expect(h.log.shown.get(r)!, `round ${r} shows after round ${r - 1}`).toBeGreaterThan(h.log.shown.get(r - 1)!)
    }
    expect(h.log.sent.get(7)! - h.log.revealed.get(6)!.at, "round 7 waits out round 6's loader").toBeGreaterThanOrEqual(loaderMs)
  })

  it("keeps a fixed interval under reduced motion", () => {
    const h = harness({ ...CONFIG, still: true })
    h.run(120_000)
    for (const [r, gap] of gaps(h.log.sent)) expect(gap, `round ${r}`).toBe(STILL_INTERVAL_MS)
  })

  it("thinks for intro.thinkAutoMs between each send landing and its develop, and never sends sooner for it", () => {
    const thinkMs = 200
    const h = harness({ ...CONFIG, thinkMs })
    h.run(120_000)
    for (let r = 3; r <= 50; r++) expect(h.log.revealed.get(r)!.at - h.log.sent.get(r)!, `round ${r}`).toBe(thinkMs)
    for (const [r, gap] of gaps(h.log.sent)) {
      expect(gap, `round ${r}`).toBeGreaterThanOrEqual(Math.max(CONFIG.minIntervalMs, Math.round(RAMP(r).intervalMs)))
      expect(h.log.sent.get(r)!, `round ${r} waits for round ${r - 1}'s develop`).toBeGreaterThanOrEqual(h.log.revealed.get(r - 1)!.at)
    }
    expect(h.log.done).not.toBeNull()
  })

  it("develops nothing more once stopped mid-thought", () => {
    const h = harness({ ...CONFIG, thinkMs: 200 })
    h.run(1000)
    expect(h.log.sent.has(3)).toBe(true)
    expect(h.log.revealed.has(3)).toBe(false)
    h.cadence.stop()
    h.run(60_000)
    expect(h.log.revealed.size).toBe(0)
  })

  it("sends nothing more once stopped", () => {
    const h = harness()
    h.run(2000)
    const sent = h.log.sent.size
    h.cadence.stop()
    h.run(60_000)
    expect(h.log.sent.size).toBe(sent)
    expect(h.log.done).toBeNull()
  })
})

describe("IN7", () => {
  const typing = { cps: 28, jitter: 0.35, punctMs: 180, seed: 7 }
  const prompt = "Try harder. Add more Hong Kong-ness to the mix. Make the image super Hong Kong"
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

  const options = { until: 6, speed: 1, intervalMs: 900, typing, mode: "type" } as const

  it("starts at double speed and keeps typing during fast rounds inside their beat", () => {
    const first = autoTyping(3, options)
    const at6 = autoTyping(6, { ...options, intervalMs: 500 })
    expect(first.mode).toBe("type")
    expect(at6.budgetMs).toBeUndefined()
    expect(sum(typingSchedule(prompt, first.config))).toBeCloseTo(sum(typingSchedule(prompt, typing)) / 2, 6)
    expect(at6.config.cps).toBeGreaterThan(first.config.cps)
    const fast = autoTyping(30, { ...options, intervalMs: 200 })
    expect(fast.mode).toBe("type")
    expect(fast.budgetMs).toBeGreaterThan(0)
    expect(fast.budgetMs).toBeLessThan(100)
    expect(autoTyping(30, { ...options, intervalMs: 200, speed: 2 }).budgetMs).toBeLessThan(fast.budgetMs!)
  })

  it("shows every prompt whole with typing off", () => {
    expect(autoTyping(3, { ...options, mode: "whole" }).mode).toBe("whole")
    expect(autoTyping(30, { ...options, mode: "whole" }).budgetMs).toBeUndefined()
  })
})
