import { describe, expect, it } from "vitest"
import defaultsJson from "./defaults.json"
import defaultsText from "./defaults.json?raw"
import {
  applySettingsFile,
  defaultsFileText,
  DEFAULTS,
  exportSettings,
  formatChange,
  isSettingKey,
  parseSettingsFile,
  parseSettingsText,
  ROW_DEFAULTS,
  validateValue,
} from "./file"
import { registry, SETTING_KEYS, type SettingKey, type Settings } from "./registry"
import { bool, collectRows, GROUPS, paneLabel, type Entry } from "./spec"

const entries = Object.entries(registry) as [SettingKey, Entry][]
const areaFiles = import.meta.glob<{ rows: Record<string, Entry> }>("./rows/*.ts", { eager: true })

describe("registry", () => {
  it("gives every row an in-range default", () => {
    for (const [key, e] of entries) expect(validateValue(key, e.default), key).toBeNull()
  })

  it("collects every area file under rows/, with each key in one file only", () => {
    const keys = Object.values(areaFiles).flatMap((m) => Object.keys(m.rows))
    expect(Object.keys(areaFiles).length).toBe(18)
    expect(keys.filter((k, i) => keys.indexOf(k) !== i), "keys in two files").toEqual([])
    expect([...keys].sort(), "keys of the files under rows/ against the registry").toEqual([...SETTING_KEYS].sort())
  })

  it("names both files when a key is in two of them", () => {
    const row = { "look.haptics": bool("LK7", "Haptics", true) }
    expect(() => collectRows({ look: row, delight: row })).toThrow("look.haptics is in both rows/look.ts and rows/delight.ts")
  })

  it("has no audio, seam or video rows, and no Audio folder", () => {
    expect(SETTING_KEYS.filter((k) => /^(audio|seam|video)\./.test(k))).toEqual([])
    expect(GROUPS.map((g) => g.title)).not.toContain("Audio")
  })

  it("files each row under the group its decision id names, in register order", () => {
    let last = 0
    for (const [key, e] of entries) {
      const g = GROUPS.findIndex((x) => x.title === e.group)
      expect(e.decision.startsWith(GROUPS[g]!.id), key).toBe(true)
      expect(/^[A-Z]+\d+$/.test(e.decision), key).toBe(true)
      expect(g, `${key} is out of group order`).toBeGreaterThanOrEqual(last)
      last = g
    }
  })

  it("labels each binding with its decision id, uniquely within a folder", () => {
    expect(paneLabel(registry["play.frameMs"])).toBe("TR7 Frame hold")
    const seen = new Set<string>()
    for (const [key, e] of entries) {
      const id = `${e.group}/${e.sub ?? ""}/${e.label}`
      expect(seen.has(id), `${key} repeats ${id}`).toBe(false)
      seen.add(id)
    }
  })

  it("keeps every target at Leo's 40 px or more", () => {
    expect(registry["look.minTarget"].min).toBe(40)
    expect(DEFAULTS["look.minTarget"]).toBeGreaterThanOrEqual(40)
  })

  it("keeps the fast-scroll duration within Leo's 3× peak-speed target", () => {
    // At the longest allowed duration, a sine ease still peaks at π/2 times average speed.
    expect(Math.PI * 44 * 500 / registry["intro.fastScrollMs"].max!).toBeGreaterThanOrEqual(6)
  })
})

describe("defaults.json", () => {
  it("holds only known keys with in-range values, in registry order", () => {
    const values = defaultsJson.values as Record<string, unknown>
    expect(defaultsJson.schema).toBe(1)
    const keys: string[] = Object.keys(values)
    expect(keys.filter((k) => !isSettingKey(k)), "unknown keys").toEqual([])
    const known = keys.filter((k): k is SettingKey => isSettingKey(k))
    for (const key of known) expect(validateValue(key, values[key]), key).toBeNull()
    expect(known).toEqual(SETTING_KEYS.filter((k) => keys.includes(k)))
  })

  it("overrides the row defaults with each value it holds", () => {
    const values = defaultsJson.values as Partial<Settings>
    for (const key of SETTING_KEYS) expect(DEFAULTS[key], key).toEqual(key in values ? values[key] : registry[key].default)
  })
})

describe("settings file", () => {
  it("round-trips export then import", () => {
    const changed: Settings = { ...DEFAULTS, "play.frameMs": 1200, "shuttle.release": "nearest", "image.ease": [0.1, 0.2, 0.3, 0.4] }
    const file = exportSettings(changed, new Date("2026-12-14T03:00:00Z"))
    expect(file.changed).toEqual(["shuttle.release", "play.frameMs", "image.ease"])
    expect(file.exportedAt).toBe("2026-12-14T03:00:00.000Z")
    const parsed = parseSettingsText(JSON.stringify(file))
    expect(parsed).toEqual({ ok: true, values: changed })
  })

  it("accepts a partial file", () => {
    expect(parseSettingsFile({ schema: 1, values: { "hold.ms": 600 } })).toEqual({ ok: true, values: { "hold.ms": 600 } })
  })

  it("rejects an unknown key, a wrong type and an out-of-range value, naming each key", () => {
    const r = parseSettingsFile({
      schema: 1,
      values: { "play.frameMz": 700, "look.haptics": "yes", "play.frameMs": 9000, "hold.ms": 600 },
    })
    expect(r.ok).toBe(false)
    expect(!r.ok && r.errors).toEqual([
      "play.frameMz: not a setting",
      'look.haptics: expected true or false, got "yes"',
      "play.frameMs: 9000 is above the maximum 5000",
    ])
  })

  it("rejects a key from the removed audio and seam rows", () => {
    const r = parseSettingsFile({ schema: 1, values: { "audio.gain": 0.7, "seam.fadeMs": 80 } })
    expect(!r.ok && r.errors).toEqual(["audio.gain: not a setting", "seam.fadeMs: not a setting"])
  })

  it("rejects every other kind of bad value", () => {
    const bad: [SettingKey, unknown, string][] = [
      ["hold.ms", 100, "hold.ms: 100 is below the minimum 200"],
      ["hold.ms", "500", 'hold.ms: expected a number, got "500"'],
      ["hold.ms", Number.NaN, "hold.ms: expected a number, got NaN"],
      ["shuttle.release", "far", 'shuttle.release: "far" is not one of next, nearest'],
      ["play.frameMs", 499, "play.frameMs: 499 is below the minimum 500"],
      ["look.playhead", "white", 'look.playhead: "white" is not a #rrggbb color'],
      ["image.ease", [0, 0, 2, 1], "image.ease: expected four numbers with x1 and x2 in 0..1"],
      ["image.ease", [0, 0, 1], "image.ease: expected four numbers with x1 and x2 in 0..1"],
      ["intro.ramp", "elsewhere.json", 'intro.ramp: read-only, stays "src/motion/theatre-state.json"'],
    ]
    for (const [key, value, message] of bad) expect(validateValue(key, value), message).toBe(message)
  })

  it("rejects a schema mismatch and text that is not JSON", () => {
    expect(parseSettingsFile({ schema: 2, values: {} })).toEqual({ ok: false, errors: ["schema: expected 1, got 2"] })
    expect(parseSettingsFile([])).toEqual({ ok: false, errors: ["the file is not a settings object"] })
    const text = parseSettingsText("{ nope")
    expect(text.ok).toBe(false)
    expect(!text.ok && text.errors[0]).toMatch(/^not JSON: /)
  })
})

describe("applySettingsFile", () => {
  it("returns the new defaults, lists each change as id, label, old and new, and writes only the overrides", () => {
    const r = applySettingsFile(ROW_DEFAULTS, { schema: 1, values: { "play.frameMs": 1200, "hold.ms": registry["hold.ms"].default } })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.values["play.frameMs"]).toBe(1200)
    expect(r.changes).toEqual([{ key: "play.frameMs", decision: "TR7", label: "Frame hold", from: 1000, to: 1200 }])
    expect(formatChange(r.changes[0]!)).toBe("TR7 Frame hold (play.frameMs): 1000 → 1200")
    expect(JSON.parse(r.text)).toEqual({ schema: 1, values: { "play.frameMs": 1200 } })
  })

  it("drops a value set back to its row default from the file", () => {
    const r = applySettingsFile({ ...ROW_DEFAULTS, "hold.ms": 600 }, { schema: 1, values: { "hold.ms": registry["hold.ms"].default } })
    expect(r.ok && JSON.parse(r.text)).toEqual({ schema: 1, values: {} })
  })

  it("writes defaults.json byte for byte as committed", () => {
    expect(defaultsFileText(DEFAULTS)).toBe(defaultsText)
  })

  it("holds Leo's saved choices for HV3, PN3 and ST2, as the file the pane's export of them imports to", () => {
    const leo = { "panel.third": "five", "bbox.show": "all", "bbox.minConf": 0.25, "hover.grid": 30, "hover.radius": 2.5, "hover.strength": 0.3, "hover.aberration": 0.3, "hover.trail": 0.7 } as const
    const r = applySettingsFile(ROW_DEFAULTS, { schema: 1, exportedAt: "2026-12-15T03:40:00.000Z", values: leo })
    expect(r.ok && r.changes.map(formatChange)).toEqual([
      "HV3 Blocks per axis (hover.grid): 22 → 30",
      "HV3 Push radius, blocks (hover.radius): 4 → 2.5",
      "HV3 Strength (hover.strength): 0.6 → 0.3",
      "HV3 RGB split (hover.aberration): 0.12 → 0.3",
      "HV3 Trail (hover.trail): 0.93 → 0.7",
      'PN3 Third tab (panel.third): "logs" → "five"',
      'ST2 Boxes shown (bbox.show): "labels" → "all"',
      "ST2 Box confidence floor (bbox.minConf): 0.35 → 0.25",
    ])
    expect(r.ok && r.text).toBe(defaultsText)
    for (const [key, value] of Object.entries(leo)) expect(DEFAULTS[key as keyof typeof leo], key).toBe(value)
    // Each sits on its slider: inside the row's range and on its step.
    for (const [key, value] of Object.entries(leo)) {
      const e = registry[key as keyof typeof leo]
      if (e.kind !== "number" || typeof value !== "number") continue
      expect(value, key).toBeGreaterThanOrEqual(e.min)
      expect(value, key).toBeLessThanOrEqual(e.max)
      expect(Math.abs(Math.round((value - e.min) / e.step) * e.step + e.min - value), `${key} on its step`).toBeLessThan(1e-9)
    }
  })
})
