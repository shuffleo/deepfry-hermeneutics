import { describe, expect, it } from "vitest"
import { CODE_BLOCKS, CODE_ROWS, codeBits, codeBlock, MAX_CLIP, MAX_FRAME, readFrameCode } from "./framecode"

// Paints a code row the way the synthetic clips draw it, into a grey RGBA frame.
function paint(width: number, height: number, clip: number, frame: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4).fill(128)
  const bits = codeBits(clip, frame)
  for (let y = height - CODE_ROWS; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = codeBlock(x, width)
      const v = bits[i] ? 255 : 0
      data.set([v, v, v, 255], (y * width + x) * 4)
    }
  }
  return data
}

describe("frame code", () => {
  it("packs a clip and a frame number into 16 blocks", () => {
    expect(CODE_BLOCKS).toBe(16)
    expect(codeBits(1, 0)).toHaveLength(16)
    expect(codeBits(0, 0).every((b) => !b)).toBe(true)
    expect(codeBits(MAX_CLIP, MAX_FRAME).every(Boolean)).toBe(true)
  })

  it("covers 49 clips and a 30 s clip at 24 fps", () => {
    expect(MAX_CLIP).toBeGreaterThanOrEqual(49)
    expect(MAX_FRAME).toBeGreaterThanOrEqual(30 * 24 - 1)
  })

  it("reads back what it painted, at Kling's size and at a small one", () => {
    for (const [w, h] of [
      [1080, 1446],
      [112, 150],
    ] as const) {
      for (const [clip, frame] of [
        [1, 0],
        [10, 47],
        [30, 119],
        [49, 71],
      ] as const) {
        expect(readFrameCode(paint(w, h, clip, frame), w, h)).toEqual({ clip, frame })
      }
    }
  })

  it("splits the width into blocks that tile it exactly", () => {
    const counts = new Array<number>(CODE_BLOCKS).fill(0)
    for (let x = 0; x < 1080; x++) counts[codeBlock(x, 1080)]!++
    expect(counts.reduce((a, b) => a + b)).toBe(1080)
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1)
  })

  it("rejects numbers it cannot hold", () => {
    expect(() => codeBits(MAX_CLIP + 1, 0)).toThrow()
    expect(() => codeBits(1, MAX_FRAME + 1)).toThrow()
  })
})
