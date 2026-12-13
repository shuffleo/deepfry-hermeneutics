import { buildTimeline, frameNumber, startOf, VIDEO_FRAME_MS } from "../src/model/timeline"
import { expect, test, VIEWS } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"

test.describe("@play", () => {
  // Image mode runs on page.clock, so the 6 s are exact; video mode runs in real time, since the clock can't drive a
  // decoder.
  test("Space or Play plays for 6 s with the LCD on the playhead, and a second press stops it", async ({ page, open, media }, info) => {
    const touch = !!info.project.use.hasTouch
    const e = engine(page)
    if (media === "image") await page.clock.install()
    await open()
    await e.ready()
    const tl = buildTimeline((await manifestOf(page, VIEWS[media])).transitions)
    const play = page.getByRole("button", { name: "Play" })
    const press = () => (touch ? play.tap() : page.keyboard.press("Space"))
    const read = () =>
      page.evaluate(() => {
        const engine = window.__hkEngine!
        const started = engine.transport().findLast((t) => t.type === "play")!
        const { at, tag } = engine.position()
        const drawn = engine.presented().at(-1)!.requested
        return { at, tag, drawn, elapsed: performance.now() - started.ts, lcd: document.querySelector('[data-part="lcd"] [data-kit="lcd-lit"]')!.textContent }
      })

    if (media === "image") await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    await press()
    await expect(play).toHaveAttribute("aria-pressed", "true")
    if (media === "image") await page.clock.runFor(6000)
    else await page.waitForTimeout(6000)

    const playing = await read()
    expect(playing.tag).toBe("playing")
    expect(Math.abs(playing.at - playing.elapsed), "playhead against elapsed time").toBeLessThanOrEqual(VIDEO_FRAME_MS)
    expect(Math.abs(playing.drawn - playing.at), "the stage keeps up with the playhead").toBeLessThanOrEqual(VIDEO_FRAME_MS)
    expect(playing.at).toBeGreaterThanOrEqual(startOf(tl, 3) - VIDEO_FRAME_MS)
    expect(playing.lcd).toBe(frameNumber(tl, playing.at))

    await press()
    await expect(play).toHaveAttribute("aria-pressed", "false")
    const stopped = await read()
    expect(stopped.tag).toBe("paused")
    const pause = (await e.transport()).findLast((t) => t.type === "pause")!
    const play0 = (await e.transport()).findLast((t) => t.type === "play")!
    expect(Math.abs(stopped.at - (pause.ts - play0.ts)), "stopped within one frame of the press").toBeLessThanOrEqual(VIDEO_FRAME_MS)
    expect(stopped.at).toBeGreaterThanOrEqual(startOf(tl, 3) - VIDEO_FRAME_MS)

    if (media === "image") await page.clock.runFor(1000)
    else await page.waitForTimeout(1000)
    const later = await read()
    expect(later.at, "the clock stays stopped").toBe(stopped.at)
    expect(later.lcd).toBe(frameNumber(tl, later.at))
  })

  test("the Play key's tooltip names its Space shortcut, and data-pressed follows playback", async ({ page, open }, info) => {
    test.skip(!!info.project.use.hasTouch, "a touch screen has no hover")
    await open()
    const play = page.getByRole("button", { name: "Play" })
    await expect(play).toHaveAttribute("aria-keyshortcuts", "Space")
    await play.hover()
    await expect(page.locator('[data-kit="tooltip"]')).toContainText("Play")
    await play.click()
    await expect(play).toHaveAttribute("data-pressed", "")
    await play.click()
    await expect(play).not.toHaveAttribute("data-pressed")
  })
})
