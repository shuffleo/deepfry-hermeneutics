import { describe, expect, it } from "vitest"
import defaultsJson from "./defaults.json"
import defaultsText from "./defaults.json?raw"
import {
  applySettingsFile,
  defaultsFileText,
  DEFAULTS,
  exportSettings,
  formatChange,
  parseSettingsFile,
  parseSettingsText,
  validateValue,
} from "./file"
import { registry, SETTING_KEYS, type SettingKey, type Settings } from "./registry"
import { GROUPS, paneLabel, type Entry } from "./spec"

const entries = Object.entries(registry) as [SettingKey, Entry][]

describe("registry", () => {
  it("gives every key an in-range default and holds no unknown default", () => {
    const values = defaultsJson.values as Record<string, unknown>
    expect(defaultsJson.schema).toBe(1)
    for (const key of SETTING_KEYS) {
      expect(values, key).toHaveProperty([key])
      expect(validateValue(key, values[key]), key).toBeNull()
    }
    expect(Object.keys(values).filter((k) => !(k in registry))).toEqual([])
  })

  it("keeps defaults.json in registry order", () => {
    expect(Object.keys(defaultsJson.values)).toEqual(SETTING_KEYS)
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
    expect(paneLabel(registry["scrub.tapMaxMs"])).toBe("TL7 Fast scrub cap")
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

  it("never lets the auto interval below the flash floor", () => {
    expect(registry["intro.minIntervalMs"].min).toBe(167)
  })
})

describe("settings file", () => {
  it("round-trips export then import", () => {
    const changed: Settings = { ...DEFAULTS, "scrub.tapMaxMs": 900, "timeline.mode": "reel", "image.ease": [0.1, 0.2, 0.3, 0.4] }
    const file = exportSettings(changed, new Date("2026-12-14T03:00:00Z"))
    expect(file.changed).toEqual(["timeline.mode", "scrub.tapMaxMs", "image.ease"])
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
      values: { "scrub.tapMaxMz": 700, "look.haptics": "yes", "scrub.tapMaxMs": 5000, "hold.ms": 600 },
    })
    expect(r.ok).toBe(false)
    expect(!r.ok && r.errors).toEqual([
      "scrub.tapMaxMz: not a setting",
      'look.haptics: expected true or false, got "yes"',
      "scrub.tapMaxMs: 5000 is above the maximum 2000",
    ])
  })

  it("rejects every other kind of bad value", () => {
    const bad: [SettingKey, unknown, string][] = [
      ["hold.ms", 100, "hold.ms: 100 is below the minimum 200"],
      ["hold.ms", "500", 'hold.ms: expected a number, got "500"'],
      ["hold.ms", Number.NaN, "hold.ms: expected a number, got NaN"],
      ["timeline.mode", "film", 'timeline.mode: "film" is not one of auto, strip, reel'],
      ["look.playhead", "white", 'look.playhead: "white" is not a #rrggbb color'],
      ["scrub.tapEase", [0, 0, 2, 1], "scrub.tapEase: expected four numbers with x1 and x2 in 0..1"],
      ["scrub.tapEase", [0, 0, 1], "scrub.tapEase: expected four numbers with x1 and x2 in 0..1"],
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
  it("returns the new defaults and lists each change as id, label, old and new", () => {
    const r = applySettingsFile(DEFAULTS, { schema: 1, values: { "scrub.tapMaxMs": 900, "hold.ms": 500 } })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.values["scrub.tapMaxMs"]).toBe(900)
    expect(r.changes).toEqual([{ key: "scrub.tapMaxMs", decision: "TL7", label: "Fast scrub cap", from: 700, to: 900 }])
    expect(formatChange(r.changes[0]!)).toBe("TL7 Fast scrub cap (scrub.tapMaxMs): 700 → 900")
    expect(JSON.parse(r.text)).toEqual({ schema: 1, values: r.values })
  })

  it("writes defaults.json byte for byte as committed", () => {
    expect(defaultsFileText(DEFAULTS)).toBe(defaultsText)
  })
})
