import { buildTimeline } from "../src/model/timeline"
import { round } from "../src/model/types"
import { expect, test, VIEWS } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { deviceOf, inspector, isPhone, WEBKIT_DUPLICATE } from "./probes/panel"
import { PERF_PROJECTS, throttle } from "./probes/perf"
import { SETTLE_MS, settledOn } from "./probes/timeline"

test.describe("@stats", () => {
  test.skip(({ media }) => media === "video", "stats and measures are the same in both modes")

  // ST2, ST3, ST5: the counts at the playhead's frame and the noise marker at its share of the line.
  test("at frame 20 each count row shows its hand count and the noise marker sits on frame 20", async ({ page, open, media, browserName }, info) => {
    test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
    const manifest = await manifestOf(page, VIEWS[media])
    const tl = buildTimeline(manifest.transitions)
    const p = inspector(page)
    await open()
    await engine(page).ready()
    await engine(page).send({ type: "TAP", to: round(20) })
    await settledOn(page, tl, 20, SETTLE_MS[browserName === "webkit" ? "webkit" : "default"])
    await p.tab("Stats").click()
    if (isPhone(info)) await page.getByRole("button", { name: "All stats" }).click()
    const scope = isPhone(info) ? p.sheet : p.region

    const counts = manifest.statLabels.filter((l) => l.L_Kind === "count")
    expect(counts.length).toBeGreaterThan(0)
    for (const label of counts) {
      const mine = manifest.stats.filter((s) => s.S_Label === label.L_Id)
      const count = mine.filter((s) => s.S_At.round === 20 && s.S_At.pos === 0).length
      const total = mine.filter((s) => s.S_At.round <= 20).length
      const row = scope.locator(`[data-part="stat-row"][data-label="${label.L_Id}"]`)
      await expect(row, label.L_Id).toHaveAttribute("data-count", String(count))
      await expect(row, label.L_Id).toHaveAttribute("data-total", String(total))
      await expect(row.locator('[data-kit="lcd-digits"]'), label.L_Id).toContainText(String(count))
    }

    const chart = scope.locator('[data-part="noise-chart"]')
    const line = await chart.locator("svg").boundingBox()
    const marker = await chart.locator('[data-part="chart-marker"]').boundingBox()
    const expected = line!.x + (line!.width * 19) / (manifest.view.V_Rounds - 1)
    expect(Math.abs(marker!.x + marker!.width / 2 - expected), "ST5 marker at frame 20, within 1 px").toBeLessThanOrEqual(1)
  })
})

// seam while the counts tween: every count changes at each frame, so each join tweens the bars.
test.describe("@perf", () => {
  test("seam holds while the counts tween during play", async ({ page, open, browserName }, info) => {
    const project = info.project.name.split(":")[0]!
    test.skip(!PERF_PROJECTS.includes(project), "perf runs on the perf projects")
    test.skip(browserName === "webkit", "software WebKit draws about one frame a second, too few to count the gaps")
    test.setTimeout(120_000)
    const touch = project === "touch-throttled"
    if (touch) await throttle(await page.context().newCDPSession(page))
    await open()
    await engine(page).ready()
    await inspector(page).tab("Stats").click()
    await engine(page).send({ type: "TAP", to: round(10) })
    await expect.poll(() => engine(page).position(), { timeout: 30_000 }).toMatchObject({ tag: "paused" })
    await engine(page).reset()
    await engine(page).send({ type: "PLAY" })
    await page.waitForTimeout(9_500)
    await engine(page).send({ type: "PAUSE" })
    const frames = await engine(page).presented()
    const gaps = frames.slice(1).map((f, i) => f.ts - frames[i]!.ts)
    const metrics = await engine(page).metrics()
    await info.attach("seam", { body: JSON.stringify({ frames: frames.length, maxGapMs: Math.max(...gaps), dropped: metrics.dropped, blank: metrics.blank }), contentType: "application/json" })
    expect.soft(gaps.filter((g) => g > 62.5).length, "seam: gaps over 1.5 frames").toBe(0)
    expect.soft(metrics.blank, "seam: blank frames").toBe(0)
  })
})
