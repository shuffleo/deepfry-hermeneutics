import { EDITOR_START, INTRO_START, OUTRO_START, phase, type IntroStep, type Phase, type PhaseEvent, type PhaseOptions } from "@/model/phase"
import { round } from "@/model/types"
import { AUTO_TEXT, canSend, doneText, home, homeStart, introStart, onReplay, replayIntro, replayOutro, sentText } from "./machine"

const OPTS: PhaseOptions = { rounds: 50 }
const STEPS: IntroStep[] = ["typing", "ready", "sending", "developing", "scrolling", "holding"]
const EVENTS: PhaseEvent[] = [
  { type: "TYPED" },
  { type: "SEND" },
  { type: "SENT" },
  { type: "DEVELOPED" },
  { type: "SCROLLED" },
  { type: "FINISH_INTRO" },
  { type: "OUTRO_DONE" },
  { type: "TAP" },
  { type: "LANDED" },
  { type: "ENDED" },
]

function introAt(r: number, step: IntroStep, auto: boolean): Phase {
  return { tag: "intro", round: round(r), step, auto }
}

describe("the intro's phase", () => {
  it("never sends on its own before two sends, whatever arrives in between", () => {
    let seed = 7
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
    for (let run = 0; run < 500; run++) {
      let p = INTRO_START
      let sends = 0
      for (let i = 0; i < 60; i++) {
        const e = EVENTS[Math.floor(random() * EVENTS.length)]!
        const next = phase(p, e, OPTS)
        if (e.type === "SEND" && next !== p) sends++
        p = next
        if (p.tag === "intro" && p.auto) expect(sends).toBeGreaterThanOrEqual(2)
      }
    }
  })

  it("starts round 3 on its own after the second image develops", () => {
    let p = INTRO_START
    for (const r of [1, 2]) {
      expect(p).toEqual(introAt(r, "typing", false))
      for (const type of ["TYPED", "SEND", "SENT", "DEVELOPED"] as const) p = phase(p, { type }, OPTS)
    }
    expect(p).toEqual(introAt(3, "typing", true))
  })

  it("keeps Send inactive while the prompt types, sends or develops, and in the rounds that send on their own", () => {
    for (const step of STEPS) {
      for (const auto of [false, true]) {
        const p = introAt(auto ? 3 : 1, step, auto)
        expect(canSend(p), `${step}, auto ${auto}`).toBe(step === "ready" && !auto)
      }
    }
    const typing = introAt(1, "typing", false)
    expect(phase(typing, { type: "SEND" }, OPTS)).toBe(typing)
    expect(canSend(EDITOR_START)).toBe(false)
  })

  it("skips to the editor from every step of every round and from the outro", () => {
    for (const r of [1, 2, 3, 50]) {
      for (const step of STEPS) expect(phase(introAt(r, step, r > 2), { type: "SKIP" }, OPTS)).toEqual(EDITOR_START)
    }
    for (const step of ["gathering", "resting", "panning"] as const) {
      expect(phase({ tag: "outro", step }, { type: "SKIP" }, OPTS)).toEqual(EDITOR_START)
    }
  })
})

describe("introStart", () => {
  it("plays on every visit unless the address skips it", () => {
    expect(introStart("?v=hk.nano-banana-pro", { everyVisit: true, seen: true })).toEqual(INTRO_START)
    expect(introStart("", { everyVisit: true, seen: false })).toEqual(INTRO_START)
    expect(introStart("?v=hk.nano-banana-pro&intro=skip", { everyVisit: true, seen: false })).toEqual(EDITOR_START)
  })

  it("opens on the outro's gather with `?intro=outro` and the developer flag only", () => {
    const o = { everyVisit: true, seen: false }
    expect(introStart("?intro=outro&devmode=true", o)).toEqual({ tag: "outro", step: "gathering" })
    expect(introStart("?intro=outro", o)).toEqual(INTRO_START)
  })

  it("plays once with intro.everyVisit off", () => {
    expect(introStart("", { everyVisit: false, seen: false })).toEqual(INTRO_START)
    expect(introStart("", { everyVisit: false, seen: true })).toEqual(EDITOR_START)
  })
})

describe("home", () => {
  const VISIT = { everyVisit: true, seen: false }

  it("opens on the intro, with no editor under it yet", () => {
    expect(homeStart("", VISIT)).toEqual({ phase: INTRO_START, run: 0, editor: false, intro: true })
  })

  it("opens straight into the editor when the address skips the intro", () => {
    expect(homeStart("?intro=skip", VISIT)).toEqual({ phase: EDITOR_START, run: 0, editor: true, intro: false })
  })

  it("mounts the editor on SKIP and keeps the intro over it until the intro has faded out", () => {
    let s = homeStart("", VISIT)
    s = home(s, { type: "TYPED" }, OPTS)
    s = home(s, { type: "SKIP" }, OPTS)
    expect(s).toEqual({ phase: EDITOR_START, run: 0, editor: true, intro: true })
    s = home(s, { type: "GONE" }, OPTS)
    expect(s).toEqual({ phase: EDITOR_START, run: 0, editor: true, intro: false })
  })

  it("mounts the editor under the intro once the rounds send on their own, not before", () => {
    let s = homeStart("", VISIT)
    for (const r of [1, 2]) {
      for (const type of ["TYPED", "SEND", "SENT"] as const) s = home(s, { type }, OPTS)
      expect(s.editor, `round ${r}`).toBe(false)
      s = home(s, { type: "DEVELOPED" }, OPTS)
    }
    expect(s).toEqual({ phase: introAt(3, "typing", true), run: 0, editor: true, intro: true })
  })

  it("opens the outro over a mounted editor", () => {
    expect(homeStart("?intro=outro&devmode=true", VISIT)).toEqual({ phase: OUTRO_START, run: 0, editor: true, intro: true })
  })

  it("replays the intro from the start over the editor, which stays mounted", () => {
    const s = home(homeStart("?intro=skip", VISIT), { type: "REPLAY" }, OPTS)
    expect(s).toEqual({ phase: INTRO_START, run: 1, editor: true, intro: true })
  })

  it("replays the outro over the editor, from round 50 developed", () => {
    const s = home(homeStart("?intro=skip", VISIT), { type: "REPLAY", from: "outro" }, OPTS)
    expect(s).toEqual({ phase: { tag: "outro", step: "gathering" }, run: 1, editor: true, intro: true })
  })

  it("keeps the intro mounted through the pan and a skip, until it reports GONE", () => {
    let s = home(homeStart("?intro=outro&devmode=true", VISIT), { type: "OUTRO_DONE" }, OPTS)
    s = home(s, { type: "TAP" }, OPTS)
    expect(s).toEqual({ phase: { tag: "outro", step: "panning" }, run: 0, editor: true, intro: true })
    s = home(s, { type: "SKIP" }, OPTS)
    expect(s).toEqual({ phase: EDITOR_START, run: 0, editor: true, intro: true })
    expect(home(s, { type: "LANDED" }, OPTS)).toBe(s)
    expect(home(s, { type: "GONE" }, OPTS)).toEqual({ phase: EDITOR_START, run: 0, editor: true, intro: false })
  })
})

describe("the live region", () => {
  it("names the prompt and the image each send develops", () => {
    expect(sentText(round(1))).toBe("Prompt 1 sent. Image 01 is developing.")
    expect(sentText(round(2))).toBe("Prompt 2 sent. Image 02 is developing.")
  })

  it("says when the rounds start sending on their own, and when the editor is ready, and nothing per round", () => {
    expect(AUTO_TEXT).toBe("The chat continues automatically.")
    expect(doneText(round(50))).toBe("Round 50. The editor is ready.")
  })
})

describe("replayIntro and replayOutro", () => {
  it("reach every listener until it unsubscribes", () => {
    const calls: string[] = []
    const off = onReplay((from) => calls.push(from))
    replayIntro()
    replayOutro()
    off()
    replayIntro()
    expect(calls).toEqual(["intro", "outro"])
  })
})
