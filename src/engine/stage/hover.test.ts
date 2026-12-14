import { describe, expect, it } from "vitest"
import { DEFAULTS } from "@/settings/file"
import { createHoverField, type HoverConfig } from "./hover"

const cfg: HoverConfig = {
  grid: DEFAULTS["hover.grid"],
  radius: DEFAULTS["hover.radius"],
  strength: DEFAULTS["hover.strength"],
  trail: DEFAULTS["hover.trail"],
}
const FRAME_MS = 1000 / 60

// The offset of the cell under a frame point, in frame units. Cells are 32-bit floats, as the texture takes them.
const at = (field: ReturnType<typeof createHoverField>, x: number, y: number) => {
  const i = Math.min(field.grid - 1, Math.floor(x * field.grid))
  const j = Math.min(field.grid - 1, Math.floor(y * field.grid))
  return { x: field.cells[2 * (j * field.grid + i)]!, y: field.cells[2 * (j * field.grid + i) + 1]! }
}

describe("the hover cue's field (HV1, HV3)", () => {
  it("pushes the blocks near the pointer along its motion and leaves the rest still", () => {
    const field = createHoverField()
    field.move({ x: 0.5, y: 0.5 }, cfg)
    expect(field.energy()).toBe(0)
    field.move({ x: 0.52, y: 0.5 }, cfg)
    expect(field.energy()).toBeGreaterThan(0)
    expect(at(field, 0.52, 0.5).x).toBeGreaterThan(0)
    expect(Math.abs(at(field, 0.52, 0.5).y)).toBeLessThan(1e-9)
    expect(at(field, 0.05, 0.05)).toEqual({ x: 0, y: 0 })
    field.move({ x: 0.52, y: 0.47 }, cfg)
    expect(at(field, 0.52, 0.47).y).toBeLessThan(0)
  })

  it("never pushes a block further than the push radius, however fast the pointer", () => {
    const field = createHoverField()
    field.move({ x: 0.1, y: 0.5 }, cfg)
    for (let i = 0; i < 20; i++) field.move({ x: i % 2 ? 0.1 : 0.9, y: 0.5 }, cfg)
    const reach = cfg.radius / cfg.grid
    for (let k = 0; k < field.cells.length; k++) expect(Math.abs(field.cells[k]!)).toBeLessThanOrEqual(reach + 1e-6)
  })

  it("settles by the trail factor per 60 Hz frame, whatever the frame rate", () => {
    const a = createHoverField()
    const b = createHoverField()
    for (const f of [a, b]) {
      f.move({ x: 0.5, y: 0.5 }, cfg)
      f.move({ x: 0.53, y: 0.5 }, cfg)
    }
    const before = at(a, 0.53, 0.5).x
    a.step(FRAME_MS, cfg)
    b.step(FRAME_MS / 2, cfg)
    b.step(FRAME_MS / 2, cfg)
    expect(at(a, 0.53, 0.5).x).toBeCloseTo(before * cfg.trail, 6)
    expect(at(b, 0.53, 0.5).x).toBeCloseTo(before * cfg.trail, 6)
  })

  it("comes back to exactly zero once the trail fades", () => {
    const field = createHoverField()
    field.move({ x: 0.5, y: 0.5 }, cfg)
    field.move({ x: 0.55, y: 0.52 }, cfg)
    for (let i = 0; i < 600 && field.energy() > 0; i++) field.step(FRAME_MS, cfg)
    expect(field.energy()).toBe(0)
    expect(field.cells.every((v) => v === 0)).toBe(true)
  })

  it("starts over from the pointer's next entry, and rebuilds at a new grid size", () => {
    const field = createHoverField()
    field.move({ x: 0.2, y: 0.2 }, cfg)
    field.leave()
    field.move({ x: 0.8, y: 0.8 }, cfg)
    expect(field.energy()).toBe(0)
    field.move({ x: 0.82, y: 0.8 }, { ...cfg, grid: 10 })
    expect(field.grid).toBe(10)
    expect(field.cells.length).toBe(2 * 10 * 10)
    expect(field.energy()).toBeGreaterThan(0)
    field.clear()
    expect(field.energy()).toBe(0)
  })

  it("pushes nothing at zero strength", () => {
    const field = createHoverField()
    field.move({ x: 0.5, y: 0.5 }, { ...cfg, strength: 0 })
    field.move({ x: 0.6, y: 0.5 }, { ...cfg, strength: 0 })
    expect(field.energy()).toBe(0)
  })
})
