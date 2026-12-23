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
    save({ "hold.ms": 900, "play.frameMs": 99999, "timeline.kind": "filmstrip", "gone.key": 1 })
    const store = createSettingsStore({ devmode: true })
    expect(store.get()["hold.ms"]).toBe(900)
    expect(store.get()["play.frameMs"]).toBe(DEFAULTS["play.frameMs"])
    expect(store.get()).not.toHaveProperty("timeline.kind")
  })

  it("persists changes with the flag and resets to the committed defaults", () => {
    const store = createSettingsStore({ devmode: true })
    store.set("shuttle.release", "nearest")
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!)).toEqual({ schema: 1, values: { "shuttle.release": "nearest" } })
    store.setMany({ "hold.ms": 600, "look.playhead": "#000000" })
    expect(store.get()).toMatchObject({ "shuttle.release": "nearest", "hold.ms": 600 })
    store.reset()
    expect(store.get()).toEqual(DEFAULTS)
    expect(localStorage.getItem(SETTINGS_KEY)).toBeNull()
  })

  it("writes layout and look values to :root as CSS variables", () => {
    const root = document.createElement("div")
    const store = createSettingsStore({ devmode: true, root })
    expect(root.style.getPropertyValue("--layout-padTop")).toBe(`${DEFAULTS["layout.padTop"]}px`)
    expect(root.style.getPropertyValue("--look-minTarget")).toBe("40px")
    expect(root.style.getPropertyValue("--look-skimmer")).toBe("")
    store.set("look.minTarget", 48)
    expect(root.style.getPropertyValue("--look-minTarget")).toBe("48px")
    expect(cssVariables(DEFAULTS)["--layout-panelW"]).toBe(`${DEFAULTS["layout.panelW"]}px`)
    expect(cssVariables(DEFAULTS)["--layout-splitMinAspect"]).toBe(String(DEFAULTS["layout.splitMinAspect"]))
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
    act(() => store.set("shuttle.release", "nearest"))
    expect(renders).toBe(before)
  })
})

describe("settings in the URL", () => {
  it("no longer opens a timeline variant: ?timeline= is not read (TL1)", () => {
    expect(urlSettings("?devmode=true&timeline=pagewheel")).toEqual({})
    expect(urlSettings("?timeline=filmstrip")).toEqual({})
  })

  it("opens a variant with the flag, for this load only, until the pane changes it", () => {
    save({ "hold.ms": 900 })
    const store = createSettingsStore({ devmode: true, overrides: { "play.touchKey": false } })
    expect(store.get()).toMatchObject({ "play.touchKey": false, "hold.ms": 900 })
    store.set("hold.ms", 700)
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).values).toEqual({ "hold.ms": 700 })
    store.set("play.touchKey", false)
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).values).toEqual({ "hold.ms": 700, "play.touchKey": false })
  })

  it("does nothing without the flag", () => {
    const store = createSettingsStore({ devmode: false, overrides: { "play.touchKey": false } })
    expect(store.get()["play.touchKey"]).toBe(true)
  })
})
