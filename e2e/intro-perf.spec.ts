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

  test("drops at most 2% of frames over rounds 5 to 47, through the speed blur, and the editor is ready after the landing", async ({ page, openIntro }, info) => {
    test.setTimeout(240_000)
    if (info.project.name === "touch-throttled") await throttle(await page.context().newCDPSession(page))
    await page.addInitScript(() => {
      const w = window as unknown as { __frames: number[]; __rounds: { round: number; t: number }[] }
      w.__frames = []
      w.__rounds = []
      const tick = (t: number) => {
        w.__frames.push(t)
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
      new MutationObserver(() => {
        const r = Number(document.querySelector<HTMLElement>('[data-part="intro"]')?.dataset.round ?? 0)
        if (r && r !== w.__rounds.at(-1)?.round) w.__rounds.push({ round: r, t: performance.now() })
      }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-round"] })
    })
    await openIntro()
    const ui = intro(page)
    for (const r of [1, 2]) {
      await expect(ui.root).toHaveAttribute("data-round", String(r), { timeout: 30_000 })
      await expect(ui.root).toHaveAttribute("data-step", "ready", { timeout: 30_000 })
      await press(ui.send, info)
    }
    await expect(ui.root).toHaveAttribute("data-step", "awaiting-tap", { timeout: 120_000 })
    const { frames, rounds } = await page.evaluate(() => {
      const w = window as unknown as { __frames: number[]; __rounds: { round: number; t: number }[] }
      return { frames: [...w.__frames], rounds: [...w.__rounds] }
    })
    // Round r's send moves the composer to round r + 1.
    const from = rounds.find((r) => r.round === 6)!.t
    const to = rounds.find((r) => r.round === 48)!.t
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
