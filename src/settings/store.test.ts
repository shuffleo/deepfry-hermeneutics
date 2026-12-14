import { act, renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"
import { DEFAULTS } from "./file"
import { SETTINGS_KEY } from "./storage"
import { createSettingsStore, cssVariables, useSetting } from "./store"
import { urlSettings } from "./url"

const save = (values: Record<string, unknown>) => localStorage.setItem(SETTINGS_KEY, JSON.stringify({ schema: 1, values }))

describe("settings store", () => {
  it("ignores saved values without the flag", () => {
    save({ "hold.ms": 900 })
    const store = createSettingsStore({ devmode: false })
    expect(store.get()["hold.ms"]).toBe(DEFAULTS["hold.ms"])
    store.set("hold.ms", 700)
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).values["hold.ms"]).toBe(900)
  })

  it("applies saved values with the flag and drops invalid ones", () => {
    save({ "hold.ms": 900, "scrub.tapMaxMs": 99999, "gone.key": 1 })
    const store = createSettingsStore({ devmode: true })
    expect(store.get()["hold.ms"]).toBe(900)
    expect(store.get()["scrub.tapMaxMs"]).toBe(DEFAULTS["scrub.tapMaxMs"])
  })

  it("persists changes with the flag and resets to the committed defaults", () => {
    const store = createSettingsStore({ devmode: true })
    store.set("timeline.mode", "reel")
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!)).toEqual({ schema: 1, values: { "timeline.mode": "reel" } })
    store.setMany({ "hold.ms": 600, "look.playhead": "#000000" })
    expect(store.get()).toMatchObject({ "timeline.mode": "reel", "hold.ms": 600 })
    store.reset()
    expect(store.get()).toEqual(DEFAULTS)
    expect(localStorage.getItem(SETTINGS_KEY)).toBeNull()
  })

  it("writes layout and look values to :root as CSS variables", () => {
    const root = document.createElement("div")
    const store = createSettingsStore({ devmode: true, root })
    expect(root.style.getPropertyValue("--layout-phone-stageMaxH")).toBe("44%")
    expect(root.style.getPropertyValue("--look-minTarget")).toBe("40px")
    expect(root.style.getPropertyValue("--look-skimmer")).toBe("#ff453a")
    store.set("look.minTarget", 48)
    expect(root.style.getPropertyValue("--look-minTarget")).toBe("48px")
    expect(cssVariables(DEFAULTS)["--layout-panel-vw"]).toBe("30vw")
    expect(Object.keys(cssVariables(DEFAULTS)).some((k) => k.includes("haptics"))).toBe(false)
  })

  it("re-renders a hook only for its own key", () => {
    const store = createSettingsStore({ devmode: true })
    let renders = 0
    const { result } = renderHook(() => {
      renders++
      return useSetting("hold.ms", store)
    })
    expect(result.current).toBe(500)
    act(() => store.set("hold.ms", 650))
    expect(result.current).toBe(650)
    const before = renders
    act(() => store.set("timeline.mode", "strip"))
    expect(renders).toBe(before)
  })
})

describe("settings in the URL", () => {
  it("reads ?timeline= as timeline.kind and drops values the registry refuses", () => {
    expect(urlSettings("?devmode=true&timeline=pagewheel")).toEqual({ "timeline.kind": "pagewheel" })
    expect(urlSettings("?timeline=filmstrip")).toEqual({ "timeline.kind": "filmstrip" })
    expect(urlSettings("?timeline=dial&hold=1")).toEqual({})
  })

  it("opens a variant with the flag, for this load only, until the pane changes it", () => {
    save({ "hold.ms": 900 })
    const store = createSettingsStore({ devmode: true, overrides: { "timeline.kind": "pagewheel" } })
    expect(store.get()).toMatchObject({ "timeline.kind": "pagewheel", "hold.ms": 900 })
    store.set("hold.ms", 700)
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).values).toEqual({ "hold.ms": 700 })
    store.set("timeline.kind", "pagewheel")
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).values).toEqual({ "hold.ms": 700, "timeline.kind": "pagewheel" })
  })

  it("does nothing without the flag", () => {
    const store = createSettingsStore({ devmode: false, overrides: { "timeline.kind": "pagewheel" } })
    expect(store.get()["timeline.kind"]).toBe("filmstrip")
  })
})
