import { describe, expect, it } from "vitest"
import { pickBox, type BoxTarget } from "./boxPick.ts"

const EDGE = 6
const box = (x: number, y: number, w: number, h: number, chip = true): BoxTarget => ({ box: { x, y, w, h }, chip: chip ? { x, y, w: 60, h: 18 } : null })

// A street sign holding a smaller character, a person crossing the sign's right edge, and a bare box with no chip.
const outer = box(100, 100, 300, 200)
const inner = box(180, 160, 80, 60)
const person = box(350, 140, 120, 220)
const bare = box(600, 100, 100, 100, false)
const scene = [outer, inner, person, bare]

describe("pickBox", () => {
  it("takes the smallest box around the pointer, so a nested box is reachable from inside it", () => {
    expect(pickBox(scene, { x: 220, y: 200 }, EDGE)).toBe(1)
    expect(pickBox(scene, { x: 140, y: 260 }, EDGE)).toBe(0)
    expect(pickBox(scene, { x: 380, y: 250 }, EDGE)).toBe(2)
  })

  it("takes an outline under the pointer over the boxes around it, so the outer box is reachable from inside", () => {
    expect(pickBox(scene, { x: 398, y: 250 }, EDGE), "the sign's right edge inside the person").toBe(0)
    expect(pickBox(scene, { x: 404, y: 250 }, EDGE), "just outside, within the tolerance").toBe(0)
    expect(pickBox(scene, { x: 420, y: 250 }, EDGE), "past it, the person").toBe(2)
  })

  it("takes a chip under the pointer over any outline or box", () => {
    expect(pickBox(scene, { x: 190, y: 170 }, EDGE), "the character's chip inside the sign").toBe(1)
    expect(pickBox(scene, { x: 150, y: 108 }, EDGE), "the sign's chip on its own corner").toBe(0)
  })

  it("between equal boxes takes the one painted on top, and between nested chips the smaller box's", () => {
    const twin = box(100, 100, 300, 200)
    expect(pickBox([outer, twin], { x: 250, y: 250 }, EDGE)).toBe(1)
    const corner = box(100, 100, 120, 80)
    expect(pickBox([outer, corner], { x: 110, y: 110 }, EDGE)).toBe(1)
  })

  it("keeps the box it holds while its chip or outline is under the pointer, and lets go once neither is", () => {
    const corner = box(100, 100, 120, 80)
    expect(pickBox([outer, corner], { x: 110, y: 110 }, EDGE, 0), "held on its chip under the other's").toBe(0)
    expect(pickBox([outer, corner], { x: 150, y: 140 }, EDGE, 0), "inside the smaller box, off both chips").toBe(1)
  })

  it("finds nothing away from every box, and a box with no chip still answers to its outline", () => {
    expect(pickBox(scene, { x: 520, y: 50 }, EDGE)).toBeNull()
    expect(pickBox(scene, { x: 600, y: 150 }, EDGE)).toBe(3)
    expect(pickBox([], { x: 0, y: 0 }, EDGE)).toBeNull()
  })
})
