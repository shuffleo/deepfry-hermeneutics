import type { ScrubMotion, ScrubSource } from "../engine/player.ts"
import { validateEntry } from "../settings/file.ts"
import { GSAP_EASES } from "../settings/rows/outro.ts"
import { bool, color, defineRows, ease, ms, num, opt, pct, px, type ValueOf } from "../settings/spec.ts"
import { DEMO_SETTINGS_KEY } from "../settings/storage.ts"

// TL7 and OT8: the demo timelines' rows and the stack-grid outro's. They stay out of the decision register, so the
// analyzer's pane, its settings file and defaults.json never list them; the demos show them in a pane of their own
// under ?devmode=true. Node reads this file too, through Playwright, so it imports by relative path.
export const DEMO_ROWS = defineRows({
  "strip.h": num("TL7", "Strip height", px(48, 120), 72),
  "reel.tileH.phone": num("TL7", "Reel tile, phone", px(48, 120), 72),
  "reel.tileH.tablet": num("TL7", "Reel tile, tablet", px(64, 160), 104),
  "reel.tileH.short": num("TL7", "Reel tile, short", px(40, 96), 56),
  "reel.snap": bool("TL7", "Reel snap", true),
  "scrub.settleMs": num("TL7", "Settle", ms(600), 150),
  "scrub.idleMs": num("TL7", "Scroll idle", ms(400, 10, 40), 120),
  "scrub.tapBaseMs": num("TL7", "Fast scrub base", ms(1000), 200),
  "scrub.tapPerFrameMs": num("TL7", "Fast scrub per frame", ms(50, 1), 10),
  "scrub.tapMaxMs": num("TL7", "Fast scrub cap", ms(2000, 10, 200), 700),
  "scrub.tapEase": ease("TL7", "Fast scrub ease", [0.45, 0, 0.55, 1]),
  "scrub.wheelPxPerFrame": num("TL7", "Wheel per frame", px(10, 200), 50),
  "scrub.resume": bool("TL7", "Resume after scrub", true),
  "skim.enabled": bool("TL7", "Hover skim", true),
  "skim.enterMs": num("TL7", "Skim entry", ms(300), 0),
  "skim.leave": opt("TL7", "Skim leave", ["fade", "scrub", "cut"], "fade"),
  "skim.leaveMs": num("TL7", "Skim leave time", ms(600), 120),
  "skim.whilePlaying": opt("TL7", "Skim while playing", ["preview", "off"], "preview"),
  "look.skimmer": color("TL7", "Skimmer", "#ff453a"),
  "outro.stack-grid.columns": num("OT8", "Columns", { min: 2, max: 16, step: 1 }, 8),
  "outro.stack-grid.scatter": num("OT8", "Scatter", pct(0, 60), 20),
  "outro.stack-grid.rotation": num("OT8", "Rotation", { min: 0, max: 45, step: 1, unit: "°" }, 10),
  "outro.stack-grid.seed": num("OT8", "Seed", { min: 0, max: 9999, step: 1 }, 1),
  "outro.stack-grid.gridMs": num("OT8", "Grid", ms(4000, 50, 100), 900),
  "outro.stack-grid.clusterMs": num("OT8", "Cluster", ms(4000, 50, 100), 700),
  "outro.stack-grid.dealMs": num("OT8", "Deal", ms(4000, 50, 100), 1100),
  "outro.stack-grid.spread": num("OT8", "Spread", ms(3000, 50), 600),
  "outro.stack-grid.spreadEase": opt("OT8", "Spread ease", GSAP_EASES, "power2.out"),
})

export type DemoKey = keyof typeof DEMO_ROWS
export type DemoSettings = { -readonly [K in DemoKey]: ValueOf<(typeof DEMO_ROWS)[K]> }

export const DEMO_KEYS = Object.keys(DEMO_ROWS) as DemoKey[]

const copy = (v: unknown) => (Array.isArray(v) ? [...v] : v)

export const DEMO_DEFAULTS: Readonly<DemoSettings> = Object.freeze(
  Object.fromEntries(DEMO_KEYS.map((k) => [k, copy(DEMO_ROWS[k].default)])) as DemoSettings,
)

// How the demo's player scrubs: the fast scrub to a tapped tile, the settle, and the skim.
export function demoMotion(s: Readonly<DemoSettings>): ScrubMotion {
  return {
    race: { baseMs: s["scrub.tapBaseMs"], perFrameMs: s["scrub.tapPerFrameMs"], maxMs: s["scrub.tapMaxMs"], ease: s["scrub.tapEase"] },
    settleMs: s["scrub.settleMs"],
    resume: s["scrub.resume"],
    skim: { enabled: s["skim.enabled"], leave: s["skim.leave"], leaveMs: s["skim.leaveMs"], whilePlaying: s["skim.whilePlaying"] },
    skimEnterMs: s["skim.enterMs"],
  }
}

export type DemoStore = {
  get(): Readonly<DemoSettings>
  subscribe(fn: () => void): () => void
  setMany(patch: Partial<DemoSettings>): void
  reset(): void
  // The motion the demo's player runs with, rebuilt when a row changes.
  motion: ScrubSource
}

// Saved only with devmode, as the register's values are.
export function createDemoStore({ devmode, storage = globalThis.localStorage }: { devmode: boolean; storage?: Storage }): DemoStore {
  let values: Readonly<DemoSettings> = devmode ? { ...DEMO_DEFAULTS, ...load(storage) } : DEMO_DEFAULTS
  let motion = demoMotion(values)
  const listeners = new Set<() => void>()
  const subscribe = (fn: () => void) => {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  }
  const commit = (next: Readonly<DemoSettings>) => {
    values = next
    motion = demoMotion(next)
    if (devmode) persist(storage, next)
    for (const fn of listeners) fn()
  }
  return {
    get: () => values,
    subscribe,
    setMany: (patch) => commit({ ...values, ...patch }),
    reset: () => commit(DEMO_DEFAULTS),
    motion: { get: () => motion, subscribe },
  }
}

function load(storage: Storage | undefined): Partial<DemoSettings> {
  try {
    const raw = storage?.getItem(DEMO_SETTINGS_KEY)
    if (!raw) return {}
    const saved = (JSON.parse(raw) as { values?: Record<string, unknown> }).values ?? {}
    const out: Partial<Record<DemoKey, unknown>> = {}
    for (const [key, value] of Object.entries(saved)) {
      if (Object.hasOwn(DEMO_ROWS, key) && validateEntry(key, DEMO_ROWS[key as DemoKey], value) === null) out[key as DemoKey] = value
    }
    return out as Partial<DemoSettings>
  } catch {
    return {}
  }
}

function persist(storage: Storage | undefined, values: Readonly<DemoSettings>) {
  const changed = DEMO_KEYS.filter((k) => JSON.stringify(values[k]) !== JSON.stringify(DEMO_DEFAULTS[k]))
  try {
    if (!changed.length) storage?.removeItem(DEMO_SETTINGS_KEY)
    else storage?.setItem(DEMO_SETTINGS_KEY, JSON.stringify({ schema: 1, values: Object.fromEntries(changed.map((k) => [k, values[k]])) }))
  } catch {
    // Private browsing can refuse writes; the live values still apply.
  }
}
