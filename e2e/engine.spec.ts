import path from "node:path"
import sharp from "sharp"
import { readFrameCode } from "../src/model/framecode"
import { buildTimeline, startOf, VIDEO_FRAME_MS } from "../src/model/timeline"
import { ms, round, type Round } from "../src/model/types"
import { dhashDistance, toGray, type Gray } from "../scripts/media/image"
import { expect, test, VIEWS } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"

const PUBLIC = path.resolve(import.meta.dirname, "../public")
// The plan's bar for a settled frame against its still.
const DHASH_MAX = 4

async function grayOf(input: Buffer | string): Promise<Gray> {
  const { data, info } = await sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  return toGray(data, info.width, info.height)
}

// Ten distinct frames from a fixed seed, so a failure names the same frames on a rerun.
function randomRounds(n: number, rounds: number, seed: number): Round[] {
  const out = new Set<number>()
  let s = seed
  while (out.size < n) {
    s = (s * 16807) % 2147483647
    out.add(1 + (s % rounds))
  }
  return [...out].map(round)
}

test.describe("@engine", () => {
  test("lands on ten random frames with each one's still on the stage", async ({ page, open, media }) => {
    const e = engine(page)
    await open()
    await e.ready()
    const manifest = await manifestOf(page, VIEWS[media])
    const tl = buildTimeline(manifest.transitions)
    const canvas = page.locator('[data-region="stage"] canvas')

    for (const r of randomRounds(10, manifest.view.V_Rounds, media === "image" ? 4 : 9)) {
      await e.send({ type: "TAP", to: r })
      await expect.poll(() => e.last(), { message: `R${r} settles on its still` }).toMatchObject({ source: "still", shown: startOf(tl, r) })
      const { tier } = (await e.stage())!
      const still = path.join(PUBLIC, "media", manifest.frames[r - 1]!.F_Src[tier])
      const d = dhashDistance(await grayOf(await canvas.screenshot()), await grayOf(still))
      expect(d, `R${r}: dHash distance from the ${tier} still`).toBeLessThanOrEqual(DHASH_MAX)
    }
  })

  test("shows the clip frame under the playhead mid-transition, by its frame code", async ({ page, open, media }) => {
    test.skip(media !== "video", "frame codes are in the synthetic clips")
    const e = engine(page)
    await open()
    await e.ready()
    const manifest = await manifestOf(page, VIEWS[media])
    const tl = buildTimeline(manifest.transitions)

    // Mid-frame times, inside a 3 s, the 2 s and the 5 s transition.
    for (const [r, frame] of [
      [2, 17],
      [10, 30],
      [30, 101],
    ] as const) {
      const at = startOf(tl, r) + (frame + 0.5) * VIDEO_FRAME_MS
      await e.send({ type: "SCRUB_START", via: "drag" })
      await e.send({ type: "SCRUB_MOVE", at: ms(at) })
      await expect
        .poll(
          async () => {
            const last = (await e.last())!
            return { source: last.source, requested: last.requested, withinFrame: Math.abs(last.shown - at) <= VIDEO_FRAME_MS / 2 }
          },
          { message: `R${r} frame ${frame}`, timeout: 15_000 },
        )
        .toEqual({ source: "video", requested: at, withinFrame: true })
      const pixels = (await e.capture(8))!
      expect(readFrameCode(pixels.data, pixels.width, pixels.height), `R${r} frame ${frame}`).toEqual({ clip: r, frame })
      await e.send({ type: "SCRUB_END" })
    }
  })

  test("draws the frame again after the WebGL context is lost and restored", async ({ page, open, media }) => {
    const e = engine(page)
    await open()
    await e.ready()
    const manifest = await manifestOf(page, VIEWS[media])
    const tl = buildTimeline(manifest.transitions)
    await e.send({ type: "TAP", to: round(7) })
    await expect.poll(() => e.last()).toMatchObject({ source: "still", shown: startOf(tl, 7) })

    const canvas = page.locator('[data-region="stage"] canvas')
    await canvas.evaluate((c) => {
      const gl = (c as HTMLCanvasElement).getContext("webgl2")!
      ;(window as unknown as { __lose: WEBGL_lose_context }).__lose = gl.getExtension("WEBGL_lose_context")!
      ;(window as unknown as { __lose: WEBGL_lose_context }).__lose.loseContext()
    })
    await expect.poll(async () => (await e.metrics()).contextLosses).toBe(1)
    const before = (await e.presented()).length
    await page.evaluate(() => (window as unknown as { __lose: WEBGL_lose_context }).__lose.restoreContext())
    await expect.poll(async () => (await e.presented()).length).toBeGreaterThan(before)

    const { tier } = (await e.stage())!
    const still = path.join(PUBLIC, "media", manifest.frames[6]!.F_Src[tier])
    await expect
      .poll(async () => dhashDistance(await grayOf(await canvas.screenshot()), await grayOf(still)), { message: "R07 after the restore" })
      .toBeLessThanOrEqual(DHASH_MAX)
  })

  test("picks the stage tier by device pixels and caps the backing store at the source's width", async ({ page, open, media }) => {
    const e = engine(page)
    await open()
    await e.ready()
    await expect.poll(async () => (await e.last())?.source).toBe("still")
    const css = await page.locator('[data-region="stage"] canvas').evaluate((c) => ({ w: c.clientWidth, dpr: devicePixelRatio }))
    const still = (await e.stage())!
    expect(still.tier).toBe(css.w * css.dpr <= 1008 ? "mid" : "full")
    expect(still.backing.width).toBe(Math.min(Math.round(css.w * css.dpr), still.source.width))
    if (media !== "video") return

    const manifest = await manifestOf(page, VIEWS[media])
    const tl = buildTimeline(manifest.transitions)
    await e.send({ type: "SCRUB_START", via: "drag" })
    await e.send({ type: "SCRUB_MOVE", at: ms(startOf(tl, 4) + 500) })
    await expect.poll(async () => (await e.last())?.source, { timeout: 15_000 }).toBe("video")
    const clip = (await e.stage())!
    expect(clip.source.width).toBe(manifest.transitions[3]!.T_Clip!.C_W)
    expect(clip.backing.width).toBe(Math.min(Math.round(css.w * css.dpr), clip.source.width))
  })
})
