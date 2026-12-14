import type { IProjectConfig } from "@theatre/core"
import state from "./theatre-state.json"

export const EASES = ["none", "power1.out", "power2.out", "power3.out", "power1.inOut", "power2.inOut", "sine.inOut", "expo.out"] as const
export type Ease = (typeof EASES)[number]

// A turn of the conversation: the sent prompt's move from the composer into the thread, which carries the thread
// with it, and the develop's sweep down the image under a soft edge `bandShare` of its height.
export type Turn = { sendMs: number; sendEase: Ease; revealEase: Ease; bandShare: number }

// The Theatre object's defaults. theatre-state.json, exported from the studio, overrides them.
export const TURN: Turn = { sendMs: 420, sendEase: "power3.out", revealEase: "power1.inOut", bandShare: 0.18 }

// Rounds 1 and 2 read the committed state as is, so they never wait for @theatre/core.
export function staticTurn(): Turn {
  return { ...TURN, ...(state.sheetsById.Intro.staticOverrides.byObject.turn as Partial<Turn>) }
}

export type IntroTheatre = { turn(): Turn }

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
    const project = core.getProject("HK-Maxxing", { state: state as IProjectConfig["state"] })
    const eases = Object.fromEntries(EASES.map((e) => [e, e])) as Record<Ease, Ease>
    const turn = project.sheet("Intro").object("turn", {
      sendMs: core.types.number(TURN.sendMs, { range: [0, 2000] }),
      sendEase: core.types.stringLiteral(TURN.sendEase, eases),
      revealEase: core.types.stringLiteral(TURN.revealEase, eases),
      bandShare: core.types.number(TURN.bandShare, { range: [0, 0.5] }),
    })
    await project.ready
    live = { turn: () => ({ ...turn.value }) }
    return live
  })()
  return loading
}

// The live values once Theatre has loaded, the committed ones until then.
export function turnNow(): Turn {
  return live?.turn() ?? staticTurn()
}
