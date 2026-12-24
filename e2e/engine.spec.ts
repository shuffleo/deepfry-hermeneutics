import path from "node:path"
import { dhashDistance } from "../scripts/media/image"
import { startOf } from "../src/model/timeline"
import { round, type Round } from "../src/model/types"
import { expect, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { panel, sheetSettled, showPanel } from "./probes/panel"
import { screencast, type RegionFrame } from "./probes/screencast"
import { stageDistance, stillDistance } from "./probes/still"
import { SETTLE_MS } from "./probes/timeline"

const PREVIEW = path.resolve(import.meta.dirname, "../dist")
// The plan's bar for a settled frame against its still.
const DHASH_MAX = 4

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
  // Desktop WebKit's 2x screen takes the full tier at 1440 x 900 (MD6), and a runner's software WebKit can take
  // seconds to decode a full still.
  test("lands on ten random frames with each one's still on the stage", async ({ page, settings, browserName }) => {
    const webkit = browserName === "webkit"
    test.setTimeout(webkit ? 300_000 : 120_000)
    const e = engine(page)
    // Compare the renderer to raw pixels, without the VCR's presentation filter.
    await settings({ "vcr.enabled": false }, { tools: false })
    await e.ready()
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    const canvas = page.locator('[data-region="stage"] canvas[data-part="stage-canvas"]')

    for (const r of randomRounds(10, manifest.view.V_Rounds, 4)) {
      await e.send({ type: "TAP", to: r })
      await expect
        .poll(() => e.last(), { message: `R${r} settles on its still`, timeout: webkit ? SETTLE_MS.webkit : SETTLE_MS.default })
        .toMatchObject({ source: "still", shown: startOf(tl, r) })
      const { tier } = (await e.stage())!
      const still = path.join(PREVIEW, "media", manifest.frames[r - 1]!.F_Src[tier])
      await expect.poll(() => canvas.screenshot().then(image => stillDistance(image, still)), {
        message: `R${r}: dHash distance from the ${tier} still`, timeout: webkit ? SETTLE_MS.webkit : SETTLE_MS.default,
      }).toBeLessThanOrEqual(DHASH_MAX)
    }
  })

  test("on a reload the stage goes from the empty page straight to frame 01, never through a black screen", async ({ page, open, browserName }) => {
    test.skip(browserName !== "chromium", "the DevTools screencast is Chromium's")
    const e = engine(page)
    const settled = () => expect.poll(async () => (await e.last())?.source).toBe("still")
    await open()
    await e.ready()
    await settled()
    const rect = (await page.locator('[data-region="stage"] [data-kit="display-screen"]').boundingBox())!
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
    // Chromium can interleave the old and new compositor surfaces during navigation.
    // Neither may show a black or unrelated frame, and the new surface must settle on R01.
    const means = frames.map((f) => Math.round(f.mean)).join(" ")
    expect(runs.map((r) => `${r.look}×${r.n}`).join(" "), `the stage, frame by frame (mean luminance ${means})`).toMatch(/^(?:(?:frame 01|page)×\d+ )*frame 01×\d+$/)
  })

  test("draws the frame again after the WebGL context is lost and restored", async ({ page, settings, browserName }) => {
    const webkit = browserName === "webkit"
    if (webkit) test.setTimeout(120_000)
    const settle = webkit ? SETTLE_MS.webkit : SETTLE_MS.default
    const e = engine(page)
    await settings({ "vcr.enabled": false }, { tools: false })
    await e.ready()
    const manifest = await manifestOf(page, VIEW)
    const tl = timelineFor(manifest)
    await e.send({ type: "TAP", to: round(7) })
    const r07 = { source: "still", shown: startOf(tl, 7) }
    await expect.poll(() => e.last(), { timeout: settle }).toMatchObject(r07)

    const canvas = page.locator('[data-region="stage"] canvas[data-part="stage-canvas"]')
    const original = await canvas.screenshot()
    await canvas.evaluate((c) => {
      const gl = (c as HTMLCanvasElement).getContext("webgl2")!
      ;(window as unknown as { __lose: WEBGL_lose_context }).__lose = gl.getExtension("WEBGL_lose_context")!
      ;(window as unknown as { __lose: WEBGL_lose_context }).__lose.loseContext()
    })
    await expect.poll(async () => (await e.metrics()).contextLosses).toBe(1)
    const before = (await e.presented()).length
    await page.evaluate(() => (window as unknown as { __lose: WEBGL_lose_context }).__lose.restoreContext())
    await expect.poll(async () => (await e.presented()).slice(before), { timeout: settle }).toContainEqual(expect.objectContaining(r07))
    // Compare the same browser's rendering on both sides of the reset; the
    // separate settled-frame test checks the renderer against source pixels.
    await expect
      .poll(async () => stageDistance(original, await canvas.screenshot()), { message: "R07 after the restore", timeout: settle })
      .toBeLessThanOrEqual(DHASH_MAX)
  })

  test("the probe page runs every scenario and prints JSON headed by the device and both viewports", async ({ page }, info) => {
    test.setTimeout(300_000)
    await page.goto("/probe/?rounds=1&auto=1")
    await page.waitForFunction(() => window.__probe?.done, null, { timeout: 280_000, polling: 500 })
    const json = JSON.parse((await page.locator("#out").textContent())!)
    const viewport = info.project.use.viewport!
    const orientation = viewport.height >= viewport.width ? "portrait" : "landscape"
    expect(json).toMatchObject({ probe: 1, ua: await page.evaluate(() => navigator.userAgent), reloadedDuringRun: null })
    expect(json.os).toEqual(expect.any(String))
    expect(json.viewport[orientation]).toMatchObject({ innerWidth: viewport.width, innerHeight: viewport.height })
    expect(Object.keys(json.scenarios)).toEqual(["webgl", "play", "fade", "transport"])
    expect(json.scenarios.webgl.webgl2).toBe(true)
    expect(json.scenarios.play).toMatchObject({ refused: false, stall: expect.any(Object), seam: expect.any(Object), memory: expect.any(Object) })
    expect(json.scenarios.play.frames).toBeGreaterThan(0)
    expect(json.scenarios.play.sources).not.toHaveProperty("video")
    expect(json.scenarios.fade).toMatchObject({ rounds: 1, blank: 0, lumaOff: 0 })
    // Software rendering can miss a 150 ms crossfade; @perf checks actual frame cadence.
    expect(json.scenarios.fade.fadeFrames).toEqual(expect.any(Number))
  })

  test("picks the stage tier by device pixels and caps the backing store at the source's width", async ({ page, open, browserName }) => {
    const e = engine(page)
    await open()
    await e.ready()
    await expect.poll(async () => (await e.last())?.source, { timeout: browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default }).toBe("still")
    const css = await page.locator('[data-region="stage"] canvas[data-part="stage-canvas"]').evaluate((c) => ({ w: c.clientWidth, dpr: devicePixelRatio }))
    const still = (await e.stage())!
    expect(still.tier).toBe(css.w * css.dpr <= 1008 ? "mid" : "full")
    expect(still.backing.width).toBe(Math.min(Math.round(css.w * css.dpr), still.source.width))
  })

  // On the iPad the raised sheet narrows a full-tier stage under mid's 1008 device px; a stage that swapped tiers there
  // would drop its stills and decode the other tier's while it glides, and the glide would hold still until they were in.
  test("keeps its tier through the sheet's rise and fall, loading none of the other tier's stills", async ({ page, open, browserName }, info) => {
    test.skip(info.project.name !== "ipad-pro-11", "the iPad's peeking stage is the one wide enough for full; the iPhone's is mid")
    const e = engine(page)
    const p = panel(page)
    const canvas = page.locator('[data-region="stage"] canvas[data-part="stage-canvas"]')
    const width = () => canvas.evaluate((c) => c.clientWidth * devicePixelRatio)
    await open()
    await e.ready()
    await expect.poll(async () => (await e.last())?.source, { timeout: browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default }).toBe("still")
    const { tier } = (await e.stage())!
    expect(tier, "a peeking sheet leaves the stage wide enough for full").toBe("full")
    const manifest = await manifestOf(page, VIEW)
    const others = manifest.frames.map((f) => `/media/${f.F_Src.mid}`)
    const loaded: string[] = []
    page.on("request", (req) => {
      if (others.some((src) => req.url().endsWith(src))) loaded.push(req.url())
    })

    await showPanel(page)
    expect(await width(), "the raised sheet narrows the stage under mid's width").toBeLessThanOrEqual(1008)
    expect((await e.stage())!.tier).toBe(tier)
    await p.close.click()
    await sheetSettled(page)
    expect((await e.stage())!.tier).toBe(tier)
    expect(loaded, "mid stills loaded while the sheet moved").toEqual([])
  })
})
