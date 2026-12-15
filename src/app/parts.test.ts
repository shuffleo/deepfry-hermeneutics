import { describe, expect, it } from "vitest"
import { SETTING_KEYS } from "@/settings/registry"
import { collectWired, WIRED } from "@/settings/wired"
import { KEYS } from "./keymap"
import { collectKeyed, collectParts, inSlot } from "./parts"
import { OVERLAYS } from "./stage/overlays"
import { barParts, TOOLBAR, TOOLBAR_SLOTS } from "./toolbar/parts"

const C = () => null
const slots = ["start", "center", "end"] as const

describe("collectParts", () => {
  it("sorts by slot, then order", () => {
    const parts = collectParts(
      {
        "./Loupe.tsx": { part: { slot: "end", order: 10, Component: C } },
        "./Lcd.tsx": { part: { slot: "start", order: 10, Component: C } },
        "./DevKey.tsx": { part: { slot: "end", order: 90, Component: C } },
        "./Keys.tsx": { part: { slot: "center", order: 10, Component: C } },
      },
      slots,
    )
    expect(parts.map((p) => `${p.slot}:${p.order}`)).toEqual(["start:10", "center:10", "end:10", "end:90"])
    expect(inSlot(parts, "end")).toHaveLength(2)
  })

  it("takes several parts from a file that exports parts", () => {
    const parts = collectParts(
      {
        "./Steps.tsx": {
          parts: [
            { slot: "center", order: 30, Component: C },
            { slot: "center", order: 10, Component: C },
          ],
        },
        "./Play.tsx": { part: { slot: "center", order: 20, Component: C } },
      },
      slots,
    )
    expect(parts.map((p) => p.order)).toEqual([10, 20, 30])
    expect(() => collectParts({ "./A.tsx": { parts: [] } }, slots)).toThrow("./A.tsx does not export a part")
    expect(() =>
      collectParts({ "./A.tsx": { parts: [{ slot: "end", order: 1, Component: C }] }, "./B.tsx": { part: { slot: "end", order: 1, Component: C } } }, slots),
    ).toThrow("./B.tsx and ./A.tsx both claim end at order 1")
  })

  it("fails on a missing part, an unknown slot, a bad order or a clash", () => {
    expect(() => collectParts({ "./A.tsx": {} }, slots)).toThrow("./A.tsx does not export a part")
    expect(() => collectParts({ "./A.tsx": { part: { slot: "middle", order: 1, Component: C } } }, slots)).toThrow(
      './A.tsx: slot "middle" is not one of start, center, end',
    )
    expect(() => collectParts({ "./A.tsx": { part: { slot: "end", order: "1", Component: C } } }, slots)).toThrow("order")
    expect(() => collectParts({ "./A.tsx": { part: { slot: "end", order: 1 } } }, slots)).toThrow("Component")
    expect(() =>
      collectParts(
        {
          "./A.tsx": { part: { slot: "end", order: 1, Component: C } },
          "./B.tsx": { part: { slot: "end", order: 1, Component: C } },
        },
        slots,
      ),
    ).toThrow("./B.tsx and ./A.tsx both claim end at order 1")
  })
})

describe("collectKeyed", () => {
  it("orders keymap parts and rejects clashes", () => {
    const keys = collectKeyed({ "./keys/b.ts": { part: { order: 20, Component: C } }, "./keys/a.ts": { part: { order: 10, Component: C } } })
    expect(keys.map((k) => k.order)).toEqual([10, 20])
    expect(() => collectKeyed({ "./keys/a.ts": { nope: 1 } })).toThrow("./keys/a.ts does not export a part")
  })
})

describe("collectWired", () => {
  it("unions wired keys and rejects unknown ones", () => {
    expect(collectWired({ "./wired/a.ts": { wired: ["hold.ms"] }, "./wired/b.ts": { wired: ["hold.ms", "play.loop"] } })).toEqual(
      new Set(["hold.ms", "play.loop"]),
    )
    expect(() => collectWired({ "./wired/a.ts": { wired: ["hold.mz"] } })).toThrow('./wired/a.ts wires "hold.mz", which is not a setting')
    expect(() => collectWired({ "./wired/a.ts": {} })).toThrow("./wired/a.ts does not export wired")
  })
})

describe("the seams in this build", () => {
  it("collect without throwing", () => {
    expect(TOOLBAR_SLOTS).toEqual(["start", "end"])
    expect(TOOLBAR.every((p) => TOOLBAR_SLOTS.includes(p.slot))).toBe(true)
    expect(Array.isArray(OVERLAYS)).toBe(true)
    expect(Array.isArray(KEYS)).toBe(true)
    for (const key of WIRED) expect(SETTING_KEYS).toContain(key)
  })

  // Figma: LOUPE, BBOX and ABOUT end the panel's toolbar row; the phone's top bar has BBOX and LOUPE on the left and
  // ABOUT on the right, beside DEV. PLAY is there only when play.touchKey adds it.
  it("place the toggles where Figma draws them", () => {
    const names = (parts: readonly { Component: { name: string } }[]) => parts.map((p) => p.Component.name)
    expect(names(inSlot(TOOLBAR, "end"))).toEqual(["PlayToggle", "LoupeKey", "BboxKey", "AboutKey"])
    expect(names(barParts("start"))).toEqual(["BboxKey", "LoupeKey", "PlayToggle"])
    expect(names(barParts("end"))).toEqual(["AboutKey"])
  })

  it("wire the developer mode rows", () => {
    for (const key of ["dev.statsCorner", "dev.paneOpen"] as const) expect(WIRED.has(key)).toBe(true)
  })

  it("wire the transport, frame hold and crossfade rows into the pane", () => {
    const keys = ["hold.ms", "shuttle.minRate", "shuttle.maxRate", "shuttle.rampMs", "shuttle.release", "play.loop", "play.touchKey", "play.frameMs", "image.fadeMs", "image.ease"] as const
    for (const key of keys) expect(WIRED.has(key), key).toBe(true)
  })
})
