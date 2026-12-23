import { describe, expect, it, vi } from "vitest"
import { drawMix, drawWrapped, mixProgress, type SourceMix } from "./sourceMix"
import { snowFrame, trackingFrame } from "./vcrNoise"
const canvas = (width = 80, height = 100) => ({ width, height }) as HTMLCanvasElement
const context = () => {
  const drawImage = vi.fn()
  return { canvas: canvas(), globalAlpha: 1, drawImage, fillRect: vi.fn(), clearRect: vi.fn(), fillStyle: "" } as unknown as CanvasRenderingContext2D
}
describe("source switches", () => {
  const outgoing = canvas(), incoming = canvas()
  const mix: SourceMix = { token: 1, outgoing, incoming, readyAt: 500, duration: 600, ease: [0, 0, 1, 1] }
  it("holds the outgoing frame until readiness and blends continuously thereafter", () => {
    expect(mixProgress({ ...mix, incoming: undefined }, 5000)).toBe(0)
    expect(mixProgress(mix, 490)).toBe(0)
    expect(mixProgress(mix, 500)).toBe(0)
    expect(mixProgress(mix, 800)).toBeCloseTo(.5)
    expect(mixProgress(mix, 1100)).toBe(1)
    expect(mixProgress({ ...mix, duration: 0 }, 500)).toBe(1)
  })
  it("wraps a full image with two copies, including negative offsets and the exact seam", () => {
    const ctx = context()
    drawWrapped(ctx, outgoing, 80, 100, -30)
    expect(ctx.drawImage).toHaveBeenNthCalledWith(1, outgoing, 0, -30, 80, 100)
    expect(ctx.drawImage).toHaveBeenNthCalledWith(2, outgoing, 0, 70, 80, 100)
    drawWrapped(ctx, outgoing, 80, 100, -100)
    expect(ctx.drawImage).toHaveBeenNthCalledWith(3, outgoing, 0, -100, 80, 100)
    expect(ctx.drawImage).toHaveBeenNthCalledWith(4, outgoing, 0, 0, 80, 100)
  })
  it("draws two wrapped images at continuous weights without fading to black", () => {
    const ctx = context()
    const alpha: number[] = []
    vi.mocked(ctx.drawImage).mockImplementation(() => { alpha.push(ctx.globalAlpha) })
    drawMix(ctx, mix, 800, -30)
    expect(alpha).toEqual([1, 1, .5, .5])
    expect(ctx.globalAlpha).toBe(1)
  })
})
describe("CodePen-style noise", () => {
  it("writes black random-alpha snow, without changing RGB", () => {
    const image = { data: new Uint8ClampedArray(8) } as ImageData
    const rand = vi.fn().mockReturnValueOnce(0).mockReturnValueOnce(.999)
    snowFrame(image, rand)
    expect([...image.data]).toEqual([0,0,0,0,0,0,0,255])
  })
  it("draws white dot tails in both mirrored tracking bands", () => {
    const ctx = context()
    trackingFrame(ctx, 300, 2, () => .5)
    expect(ctx.fillStyle).toBe("#fff")
    expect(ctx.clearRect).toHaveBeenCalledWith(0,0,80,100)
    const ys = vi.mocked(ctx.fillRect).mock.calls.map((args) => args[1])
    expect(ys.some(y => y >= 75)).toBe(true)
    expect(ys.some(y => y <= 25)).toBe(true)
  })
})
