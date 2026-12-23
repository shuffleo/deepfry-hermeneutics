import type { Page, TestInfo } from "@playwright/test"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEW } from "./fixtures"
import { manifestOf } from "./probes/engine"
import { advance, intro, introProjects, press, recordIntro } from "./probes/intro"

const T0 = new Date("2026-12-14T00:00:00Z")

async function pausedClock(page: Page) {
  await page.clock.install({ time: T0 })
  await page.clock.pauseAt(new Date(T0.getTime() + 1000))
}

async function manualSend(page: Page, info: TestInfo, round: number) {
  const ui = intro(page)
  await advance(page, async () => (await ui.root.getAttribute("data-round")) === String(round) && (await ui.root.getAttribute("data-step")) === "ready")
  await press(ui.send, info)
}

test.describe("@intro choreography", () => {
  test.beforeEach(introProjects)

  test("two manual sends, four auto sends, a fast composer and a typed final turn", async ({ page, settings }, info) => {
    test.setTimeout(180_000)
    const last = (await manifestOf(page, VIEW)).view.V_Rounds
    const limit = page.viewportSize()!.width <= 640 ? 40 : 72
    const count = Math.min(last - 7, limit)
    const rec = await recordIntro(page)
    await pausedClock(page)
    await settings({ "intro.typeCps": 120 }, { intro: true, tools: false })
    const ui = intro(page)
    const thread = ui.root.locator('[data-part="thread"]')
    await manualSend(page, info, 1)
    await manualSend(page, info, 2)
    for (const r of [3, 4, 5, 6]) {
      await advance(page, async () => (await ui.root.getAttribute("data-round")) === String(r) && (await ui.root.getAttribute("data-step")) === "sending", { stepMs: 16 })
      await expect(ui.send).toHaveAttribute("aria-disabled", "true")
      await expect(thread).toHaveAttribute("data-scroll", "locked")
      await expect(thread).toHaveCSS("overflow-y", "hidden")
      await expect(thread.locator(`[data-round="${r}"] [data-part="bubble"]`)).not.toHaveCSS("transform", "none")
    }

    const fast = thread.locator("[data-fast]")
    await advance(page, async () => (await fast.count()) > 0)
    const rounds = await fast.evaluateAll((els) => els.map((el) => Number(el.getAttribute("data-round"))))
    expect(rounds).toHaveLength(count)
    expect(rounds[0]).toBe(7)
    expect(rounds.at(-1)).toBe(last - 1)
    expect(rounds.every((round, i) => i === 0 || round > rounds[i - 1]!)).toBe(true)
    await expect(ui.reply(last)).toHaveCount(0)
    const sample = () => thread.evaluate((el) => ({
      y: el.scrollTop,
      t: performance.now(),
      blur: getComputedStyle(el.querySelector('[data-fast] [data-part="reply"]')!).filter,
      draft: el.closest('[data-part="intro"]')?.querySelector('[data-part="fast-prompt"]')?.textContent?.trim() ?? "",
      flights: [...el.querySelectorAll('[data-fast] [data-part="bubble"]')].some((bubble) => getComputedStyle(bubble).transform !== "none"),
    }))
    const samples = [await sample()]
    await advance(page, async () => {
      samples.push(await sample())
      return (await ui.root.getAttribute("data-round")) === String(last)
    }, { stepMs: 96, maxMs: 12000 })
    const speeds = samples.slice(2, -1).map((sample, i) => (sample.y - samples[i + 1]!.y) / (sample.t - samples[i + 1]!.t))
    const distance = samples.at(-1)!.y - samples[0]!.y
    // Measure traveled pixels per average turn pitch. Main's visible glide capped at 2 turns/s.
    const peak = Math.max(...speeds)
    const turnsPerSecond = peak * count * 1000 / distance
    info.annotations.push({ type: "peak scroll velocity", description: `${turnsPerSecond.toFixed(2)} turns/s (previous cap 2 turns/s)` })
    expect(turnsPerSecond).toBeGreaterThanOrEqual(6)
    expect(speeds.every((v) => v > 0), "there are no stops between turns").toBe(true)
    expect(speeds[0]!).toBeLessThan(peak / 2)
    expect(speeds.at(-2)!).toBeLessThan(peak / 2)
    expect(samples.some((s) => s.blur !== "none")).toBe(true)
    expect(samples.some((s) => s.flights)).toBe(false)

    expect(samples.some((s) => /^Try/.test(s.draft))).toBe(true)
    await expect(ui.root).toHaveAttribute("data-step", "typing")
    await expect(ui.composer.locator(".intro-char").first()).toBeAttached()
    await advance(page, async () => (await ui.root.getAttribute("data-step")) === "sending", { stepMs: 16 })
    await expect(thread.locator(`[data-part="turn"][data-round="${last}"] [data-part="bubble"]`)).not.toHaveCSS("transform", "none")
    await advance(page, async () => (await ui.root.getAttribute("data-step")) === "holding", { stepMs: 16 })
    const holding = await sample()
    await page.clock.runFor(DEFAULTS["intro.finalPauseMs"] - 150)
    expect((await sample()).y).toBe(holding.y)
    await expect(ui.reply(last)).toHaveAttribute("data-stage", "developed")
    await advance(page, async () => (await ui.root.getAttribute("data-phase")) === "outro")

    const steps = await rec.steps()
    const at = (round: number, step: string) => steps.find((s) => s.round === String(round) && s.step === step)!.t
    expect([...new Set(steps.filter((s) => s.step === "sending").map((s) => s.round))]).toEqual(["1", "2", "3", "4", "5", "6", String(last)])
    expect(at(4, "sending") - at(4, "ready")).toBeLessThan(at(3, "sending") - at(3, "ready"))
    expect(at(4, "developing") - at(4, "sending")).toBeLessThan(at(3, "developing") - at(3, "sending"))
  })

  test("reduced motion lands on the final result without the fast scroll", async ({ page, settings }, info) => {
    const last = (await manifestOf(page, VIEW)).view.V_Rounds
    await page.emulateMedia({ reducedMotion: "reduce" })
    await pausedClock(page)
    await settings({}, { intro: true, tools: false })
    const ui = intro(page)
    await manualSend(page, info, 1)
    await manualSend(page, info, 2)
    await advance(page, async () => Number(await ui.root.getAttribute("data-round")) === last)
    await expect(ui.root.locator("[data-fast]")).toHaveCount(0)
    await expect(ui.root.locator("[data-speed-blur]")).toHaveCount(0)
    // Inspect only the mounted reply while the clock is paused.
    const reply = ui.reply(last)
    await advance(page, async () => (await reply.count()) === 1 && (await reply.getAttribute("data-stage")) === "revealing", { stepMs: 16 })
    await expect(reply.locator('[data-layer="mid"]')).toHaveCSS("transform", "none")
  })

  test("the manual thread scrolls clear of the composer and the first result opens a focus-safe preview", async ({ page, settings }, info) => {
    test.setTimeout(120_000)
    const size = page.viewportSize()!
    await page.setViewportSize({ width: size.width, height: 610 })
    await pausedClock(page)
    await settings({ "delight.typing": false }, { intro: true, tools: false })
    const ui = intro(page)
    const thread = ui.root.getByRole("region", { name: "Chat thread" })
    await manualSend(page, info, 1)
    await advance(page, async () => (await ui.root.getAttribute("data-round")) === "2")
    await expect(thread).toHaveAttribute("data-scroll", "manual")
    const scroll = () => thread.evaluate((el) => ({ top: el.scrollTop, max: el.scrollHeight - el.clientHeight }))
    const before = await scroll()
    expect(before.max).toBeGreaterThan(before.top)
    await thread.focus()
    await page.keyboard.press("End")
    await advance(page, async () => {
      const { top, max } = await scroll()
      return max - top <= 1
    })
    const [image, composer] = await Promise.all([ui.reply(1).boundingBox(), ui.composer.boundingBox()])
    expect(composer!.y - (image!.y + image!.height)).toBeGreaterThanOrEqual(20)
    const fill = ui.root.locator('[data-part="bubble"] [data-layer="fill"]').first()
    await expect(fill).toHaveCSS("box-shadow", "none")
    await expect(fill).toHaveCSS("border-top-width", "0px")

    const opener = thread.getByRole("button", { name: /^Enlarge / })
    const dialog = ui.root.getByRole("dialog", { name: /^Preview: / })
    await press(opener, info)
    const close = dialog.getByRole("button", { name: "Close image preview" })
    await expect(close).toBeFocused()
    const preview = close.getByRole("img")
    await expect(preview).toBeVisible()
    await preview.evaluate((el: HTMLImageElement) => el.decode())
    await expect(dialog).toHaveCSS("background-color", "rgba(0, 0, 0, 0)")
    const box = (await preview.boundingBox())!
    expect(box.height).toBeGreaterThan(image!.height)
    expect(Math.abs(box.x + box.width / 2 - size.width / 2)).toBeLessThan(2)
    expect(Math.abs(box.y + box.height / 2 - 305)).toBeLessThan(2)
    expect(await dialog.evaluate((el) => getComputedStyle(el, "::backdrop").backgroundColor)).toContain("0.9")
    await page.keyboard.press("Escape")
    await expect(dialog).toHaveCount(0)
    await expect(opener).toBeFocused()
    await expect(ui.root).toHaveAttribute("data-round", "2")
    await press(opener, info)
    await press(close, info)
    await expect(opener).toBeFocused()

    await manualSend(page, info, 2)
    await advance(page, async () => (await thread.getAttribute("data-scroll")) === "locked")
    await expect(opener).toHaveCount(0)
  })
})
