import type { Locator } from "@playwright/test"
import { anchorAt, startOf } from "../src/model/timeline"
import { round } from "../src/model/types"
import { DEFAULTS } from "../src/settings/file"
import { expect, pressSpace, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor } from "./probes/engine"
import { deviceOf, expectFrame, panel, press, showPanel, WEBKIT_DUPLICATE } from "./probes/panel"
import { SETTLE_MS, settledOn } from "./probes/timeline"

// Whether the row sits inside the list's scroll viewport.
const inView = (row: Locator) =>
  row.evaluate((el) => {
    const v = el.closest('[data-kit="scroll-area-viewport"]')!.getBoundingClientRect()
    const r = el.getBoundingClientRect()
    return r.top >= v.top - 1 && r.bottom <= v.bottom + 1
  })

test.describe("@logs", () => {
  // PN8: the prompts as a numbered list, one row per frame.
  test("LOGS lists every frame's prompt in order with its two-digit frame", async ({ page, open }, info) => {
    test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
    const manifest = await manifestOf(page, VIEW)
    await open()
    await showPanel(page)
    const p = panel(page)
    await press(p.tab("Logs"), info)
    const rows = p.tabPanel.getByRole("list", { name: "Prompts" }).locator('[data-part="log-row"]')
    await expect(rows).toHaveCount(manifest.view.V_Rounds)
    expect(await rows.locator('[data-part="row-frame"]').allTextContents()).toEqual(manifest.frames.map((f) => String(f.F_Round).padStart(2, "0")))
    expect(await rows.locator('[data-part="row-text"]').allTextContents()).toEqual(manifest.frames.map((f) => f.F_Prompt))
  })

  test("the current prompt follows playback and stays in view", async ({ page, open }, info) => {
    test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
    const tl = timelineFor(await manifestOf(page, VIEW))
    const e = engine(page)
    await open()
    await e.ready()
    await showPanel(page)
    const p = panel(page)
    await press(p.tab("Logs"), info)
    await expect(p.logRow(1)).toHaveAttribute("aria-current", "true")

    await e.send({ type: "TAP", to: round(30) })
    await expect(p.logRow(30)).toHaveAttribute("aria-current", "true")
    await expect.poll(() => inView(p.logRow(30)), { message: "R30 scrolled into view" }).toBe(true)

    await pressSpace(page)
    await expect.poll(async () => anchorAt(tl, (await e.position()).at).round, { timeout: 15_000 }).toBeGreaterThanOrEqual(32)
    await pressSpace(page)
    await expect.poll(() => e.position()).toMatchObject({ tag: "paused" })
    const reached = anchorAt(tl, (await e.position()).at).round
    await expect(p.logRow(reached)).toHaveAttribute("aria-current", "true")
    await expect(p.tabPanel.locator('[data-part="log-row"][aria-current="true"]')).toHaveCount(1)
    await expect.poll(() => inView(p.logRow(reached))).toBe(true)
  })

  // PN8: a tap shows that frame at once, a seek like a finding's.
  test("a tap on a prompt shows its frame at once", async ({ page, open, browserName }, info) => {
    test.slow(browserName === "webkit", "allow time for setup and the full WebKit still-settle window")
    const tl = timelineFor(await manifestOf(page, VIEW))
    const e = engine(page)
    await open()
    await e.ready()
    await showPanel(page)
    const p = panel(page)
    await press(p.tab("Logs"), info)
    await e.reset()
    await press(p.logRow(12), info)
    await settledOn(page, tl, 12, SETTLE_MS[browserName === "webkit" ? "webkit" : "default"])
    await expectFrame(page, 12)
    const transport = await e.transport()
    expect(transport.find((t) => t.type === "seek"), "a tap is a seek").toMatchObject({ at: startOf(tl, 12) })
    expect(transport.filter((t) => t.type === "scrub-start"), "no scrub").toEqual([])
    const presented = await e.presented()
    const fading = presented.find((f) => f.source === "blend")!
    const after = presented.find((f) => f.ts >= fading.ts + DEFAULTS["image.fadeMs"])
    expect(after, "frame 12 alone image.fadeMs into the crossfade").toMatchObject({ layers: [{ round: 12, weight: 1 }] })
  })
})
