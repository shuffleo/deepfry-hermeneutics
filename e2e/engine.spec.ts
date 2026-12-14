import path from "node:path"
import { dhashDistance } from "../scripts/media/image"
import { readFrameCode } from "../src/model/framecode"
import { buildTimeline, startOf, VIDEO_FRAME_MS } from "../src/model/timeline"
import { ms, round, type Round } from "../src/model/types"
import { expect, test, VIEWS } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { screencast, type RegionFrame } from "./probes/screencast"
import { stillDistance } from "./probes/still"

const PUBLIC = path.resolve(import.meta.dirname, "../public")
// The plan's bar for a settled frame against its still.
const DHASH_MAX = 4
// A clip's first frame on a loaded machine. Linux WebKit refuses a clip's Blob URL and loads it a second time over
// HTTP, behind the stills the store is still fetching.
const CLIP_WAIT_MS = 30_000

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
    test.setTimeout(120_000)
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
      const d = await stillDistance(await canvas.screenshot(), still)
      expect(d, `R${r}: dHash distance from the ${tier} still`).toBeLessThanOrEqual(DHASH_MAX)
    }
  })

  test("shows the clip frame under the playhead mid-transition, by its frame code", async ({ page, open, media, browserName }) => {
    test.skip(media !== "video", "frame codes are in the synthetic clips")
    test.setTimeout(4 * CLIP_WAIT_MS)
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
          { message: `R${r} frame ${frame}`, timeout: CLIP_WAIT_MS },
        )
        .toEqual({ source: "video", requested: at, withinFrame: true })
      // Playwright's Linux WebKit can paint one live <video>'s frame for another, so with S1's two elements its pixels
      // may belong to the other clip. The probe page's frames scenario reads the codes on Leo's Safari instead.
      if (browserName !== "webkit") {
        const pixels = (await e.capture(8))!
        const code = readFrameCode(pixels.data, pixels.width, pixels.height)
        // Desktop Firefox shows R2's clip three frames past a paused seek in the editor, with currentTime on target;
        // no smaller page reproduces it. Chromium holds the exact frame.
        const late = browserName === "firefox" ? 3 : 0
        expect(code.clip, `R${r} frame ${frame}`).toBe(r)
        expect(code.frame - frame, `R${r} frame ${frame}: frames past the target`).toBeGreaterThanOrEqual(0)
        expect(code.frame - frame, `R${r} frame ${frame}: frames past the target`).toBeLessThanOrEqual(late)
      }
      await e.send({ type: "SCRUB_END" })
    }
  })

  test("on a reload the stage goes from the empty page straight to frame 01, never through a black screen", async ({ page, open, browserName }) => {
    test.skip(browserName !== "chromium", "the DevTools screencast is Chromium's")
    const e = engine(page)
    const settled = () => expect.poll(async () => (await e.last())?.source).toBe("still")
    await open()
    await e.ready()
    await settled()
    const rect = (await page.locator('[data-kit="display-screen"]').boundingBox())!
    const frames = await screencast(page, rect, async () => {
      await page.reload()
      await e.ready()
      await settled()
      // Time for the sharp still's frame to reach the screencast.
      await page.waitForTimeout(250)
    })

    const still = frames.at(-1)!
    const look = (f: RegionFrame) => {
      if (f.std < 3 && f.mean > 128) return "page"
      if (dhashDistance(f.gray, still.gray) <= DHASH_MAX) return "frame 01"
      return f.dark > 0.9 ? "black" : "other"
    }
    const runs: { look: string; n: number }[] = []
    for (const f of frames) {
      const l = look(f)
      if (runs.at(-1)?.look === l) runs.at(-1)!.n++
      else runs.push({ look: l, n: 1 })
    }
    // The old document stays on screen until the new one paints, then the editor's empty page, then frame 01.
    const means = frames.map((f) => Math.round(f.mean)).join(" ")
    expect(runs.map((r) => `${r.look}×${r.n}`).join(" "), `the stage, frame by frame (mean luminance ${means})`).toMatch(/^(frame 01×\d+ )?(page×\d+ )?frame 01×\d+$/)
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
      .poll(async () => stillDistance(await canvas.screenshot(), still), { message: "R07 after the restore" })
      .toBeLessThanOrEqual(DHASH_MAX)
  })

  test("the probe page runs every scenario and prints JSON headed by the device and both viewports", async ({ page, media, browserName }, info) => {
    test.skip(media !== "image", "the probe page runs both modes itself")
    test.setTimeout(300_000)
    await page.goto("/probe/?rounds=1&auto=1")
    await page.waitForFunction(() => window.__probe?.done, null, { timeout: 280_000, polling: 500 })
    const json = JSON.parse((await page.locator("pre").textContent())!)
    const viewport = info.project.use.viewport!
    const orientation = viewport.height >= viewport.width ? "portrait" : "landscape"
    expect(json).toMatchObject({ probe: 1, ua: await page.evaluate(() => navigator.userAgent), reloadedDuringRun: null })
    expect(json.os).toEqual(expect.any(String))
    expect(json.viewport[orientation]).toMatchObject({ innerWidth: viewport.width, innerHeight: viewport.height })
    expect(json.scenarios.webgl.webgl2).toBe(true)
    expect(json.scenarios.range.pass).toBe(true)
    for (const clip of json.scenarios.decoders.clips) expect(clip).toMatchObject({ shownFrame: clip.seekFrame, codeClip: clip.clip })
    for (const clip of json.scenarios.frames.clips) expect(clip.shown, `frames: round ${clip.round}`).toEqual(expect.any(Object))
    if (browserName === "chromium") expect(json.scenarios.frames.pass, "frames").toBe(true)
    for (const mode of ["play-image", "play-video"]) {
      expect(json.scenarios[mode], mode).toMatchObject({ refused: false, stall: expect.any(Object), seam: expect.any(Object), memory: expect.any(Object) })
      expect(json.scenarios[mode].frames, mode).toBeGreaterThan(0)
    }
  })

  test("picks the stage tier by device pixels and caps the backing store at the source's width", async ({ page, open, media }) => {
    test.setTimeout(2 * CLIP_WAIT_MS)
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
    await expect.poll(async () => (await e.last())?.source, { timeout: CLIP_WAIT_MS }).toBe("video")
    const clip = (await e.stage())!
    expect(clip.source.width).toBe(manifest.transitions[3]!.T_Clip!.C_W)
    expect(clip.backing.width).toBe(Math.min(Math.round(css.w * css.dpr), clip.source.width))
  })
})
