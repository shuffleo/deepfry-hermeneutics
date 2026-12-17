import { expect, test } from "./fixtures"
import { engine } from "./probes/engine"
import { expectEditorOnFrame01, intro, press } from "./probes/intro"
import { outro } from "./probes/outro"
import { PERF_PROJECTS, throttle } from "./probes/perf"

// A trace's screencast costs the 1440 px page up to a fifth of its frames, which a visitor's browser never pays.
test.use({ trace: "off" })

test.describe("@perf", () => {
  test.beforeEach(({ browserName }, info) => {
    const device = info.project.name
    info.skip(!PERF_PROJECTS.includes(device) || browserName !== "chromium", "throttles come from Chromium's CDP")
  })

  test("drops at most 2% of frames during the fast scroll, and the editor is ready after the landing", async ({ page, openIntro }, info) => {
    test.setTimeout(240_000)
    if (info.project.name === "touch-throttled") await throttle(await page.context().newCDPSession(page))
    await page.addInitScript(() => {
      const w = window as unknown as { __frames: number[]; __scroll: { from?: number; to?: number } }
      w.__frames = []
      w.__scroll = {}
      const tick = (t: number) => {
        w.__frames.push(t)
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
      new MutationObserver(() => {
        if (document.querySelector("[data-fast]")) w.__scroll.from ??= performance.now()
        if (document.querySelector('[data-part="intro"][data-round="50"][data-step="typing"]')) w.__scroll.to ??= performance.now()
      }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-step"] })
    })
    await openIntro()
    const ui = intro(page)
    for (const r of [1, 2]) {
      await expect(ui.root).toHaveAttribute("data-round", String(r), { timeout: 30_000 })
      await expect(ui.root).toHaveAttribute("data-step", "ready", { timeout: 30_000 })
      await press(ui.send, info)
    }
    await expect(ui.root).toHaveAttribute("data-step", "resting", { timeout: 120_000 })
    const { frames, scroll } = await page.evaluate(() => {
      const w = window as unknown as { __frames: number[]; __scroll: { from?: number; to?: number } }
      return { frames: [...w.__frames], scroll: w.__scroll }
    })
    const from = scroll.from!
    const to = scroll.to!
    expect(to).toBeGreaterThan(from)
    const inside = frames.filter((t) => t >= from && t <= to)
    const gaps = inside.slice(1).map((t, i) => t - inside[i]!)
    const frame = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 2)]!
    const dropped = gaps.reduce((n, g) => n + Math.max(0, Math.round(g / frame) - 1), 0)
    info.annotations.push({ type: "dropped frames", description: `${dropped} of ${Math.round((to - from) / frame)}` })
    expect(dropped / ((to - from) / frame), `${dropped} of ${Math.round((to - from) / frame)} frames`).toBeLessThanOrEqual(0.02)

    await press(outro(page).tap, info)
    await expect(ui.root).toHaveCount(0, { timeout: 30_000 })
    await engine(page).ready()
    await expectEditorOnFrame01(page)
  })
})
