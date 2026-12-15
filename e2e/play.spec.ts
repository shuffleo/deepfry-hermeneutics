import { buildTimeline, FRAME_TOLERANCE_MS, frameNumber, startOf } from "../src/model/timeline"
import { expect, expectNoSoundControls, soundsStarted, test, VIEW } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { PERF_PROJECTS, runProbe } from "./probes/perf"

test.describe("@play", () => {
  // On page.clock, so the 6 s are exact.
  test("Space or Play plays for 6 s with the LCD on the playhead and no sound of its own, and a second press stops it", async ({ page, open }, info) => {
    const touch = !!info.project.use.hasTouch
    const e = engine(page)
    await page.clock.install()
    await open()
    await e.ready()
    const tl = buildTimeline((await manifestOf(page, VIEW)).transitions)
    const play = page.getByRole("button", { name: "Play" })
    const press = () => (touch ? play.tap() : page.keyboard.press("Space"))
    const read = () =>
      page.evaluate(() => {
        const engine = window.__hkEngine!
        const started = engine.transport().findLast((t) => t.type === "play")!
        // Elapsed time is read at the clock's own tick, so a busy main thread between ticks does not count against it.
        const { at, tag, now } = engine.position()
        const drawn = engine.presented().at(-1)!.requested
        return { at, tag, drawn, elapsed: now - started.ts, lcd: document.querySelector('[data-part="lcd"] [data-kit="lcd-lit"]')!.textContent }
      })

    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    await press()
    await expect(play).toHaveAttribute("aria-pressed", "true")
    const pressed = (await soundsStarted(page)).length
    await page.clock.runFor(6000)
    expect(await soundsStarted(page), "sounds while it played").toHaveLength(pressed)

    const playing = await read()
    expect(playing.tag).toBe("playing")
    expect(Math.abs(playing.at - playing.elapsed), "playhead against elapsed time").toBeLessThanOrEqual(FRAME_TOLERANCE_MS)
    expect(Math.abs(playing.drawn - playing.at), "the stage keeps up with the playhead").toBeLessThanOrEqual(FRAME_TOLERANCE_MS)
    expect(playing.at).toBeGreaterThanOrEqual(startOf(tl, 3) - FRAME_TOLERANCE_MS)
    expect(playing.lcd).toBe(frameNumber(tl, playing.at))

    await press()
    await expect(play).toHaveAttribute("aria-pressed", "false")
    const stopped = await read()
    expect(stopped.tag).toBe("paused")
    const pause = (await e.transport()).findLast((t) => t.type === "pause")!
    const play0 = (await e.transport()).findLast((t) => t.type === "play")!
    expect(Math.abs(stopped.at - (pause.ts - play0.ts)), "stopped within one frame of the press").toBeLessThanOrEqual(FRAME_TOLERANCE_MS)
    expect(stopped.at).toBeGreaterThanOrEqual(startOf(tl, 3) - FRAME_TOLERANCE_MS)

    await page.clock.runFor(1000)
    const later = await read()
    expect(later.at, "the clock stays stopped").toBe(stopped.at)
    expect(later.lcd).toBe(frameNumber(tl, later.at))
    await expectNoSoundControls(page)
  })

  // The kit's drum ticks as each page passes its center. Playback turns it a page a frame, from outside, and only a
  // turn the visitor makes ticks.
  test("playback turns the page wheel without a sound, and a turn the visitor makes ticks", async ({ page, open }, info) => {
    const touch = !!info.project.use.hasTouch
    await page.clock.install()
    await open({ devmode: "true", timeline: "pagewheel" })
    await engine(page).ready()
    const wheel = page.getByRole("slider", { name: "Frames" })
    await expect(wheel).toHaveAttribute("aria-valuenow", "1")
    const play = page.getByRole("button", { name: "Play" })
    const press = () => (touch ? play.tap() : page.keyboard.press("Space"))

    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    await press()
    await expect(play).toHaveAttribute("aria-pressed", "true")
    const pressed = (await soundsStarted(page)).length
    await page.clock.runFor(6000)
    await expect(wheel, "playback turned the drum").not.toHaveAttribute("aria-valuenow", "1")
    expect(await soundsStarted(page), "sounds while playback turned the drum").toHaveLength(pressed)

    await press()
    await expect(play).toHaveAttribute("aria-pressed", "false")
    const stopped = (await soundsStarted(page)).length
    await wheel.focus()
    await page.keyboard.press("ArrowRight")
    await page.clock.runFor(1000)
    expect((await soundsStarted(page)).length, "a turn the visitor makes ticks").toBeGreaterThan(stopped)
  })

  test("the Play key's tooltip names its Space shortcut, and data-pressed follows playback", async ({ page, open }, info) => {
    test.skip(!!info.project.use.hasTouch, "a touch screen has no hover")
    await open()
    const play = page.getByRole("button", { name: "Play" })
    await expect(play).toHaveAttribute("aria-keyshortcuts", "Space")
    await play.hover()
    await expect(page.getByRole("tooltip")).toContainText("Play")
    await play.click()
    await expect(play).toHaveAttribute("data-pressed", "")
    await play.click()
    await expect(play).not.toHaveAttribute("data-pressed")
  })
})

// The baseline for pr-05 onward: one full play through the probe page, which Leo also runs on his devices.
test.describe("@perf", () => {
  test("one full play: stall, seam and memory", async ({ page }, info) => {
    test.skip(!PERF_PROJECTS.includes(info.project.name), "perf runs on the perf projects")
    test.setTimeout(330_000)
    const run = await runProbe(page, "play", { throttle: info.project.name === "touch-throttled" })
    const total = buildTimeline((await manifestOf(page, VIEW)).transitions).total
    await info.attach(`perf-${info.project.name}.json`, { body: JSON.stringify(run, null, 2), contentType: "application/json" })
    const { play, heapMb } = run
    expect.soft(play.refused, "play() refused").toBe(false)
    expect.soft(play.endedAt, "played to the end").toBeGreaterThanOrEqual(total)
    expect.soft(play.stall.underruns, "stall: underruns").toBe(0)
    expect.soft(play.seam.gapsOver62ms, "seam: gaps over 1.5 frames").toBe(0)
    expect.soft(play.seam.blank, "seam: blank frames").toBe(0)
    if (run.touch) {
      expect.soft(play.memory.decodedMb, "memory: decoded MB").toBeLessThanOrEqual(300)
      expect.soft(play.memory.contextLosses, "memory: context losses").toBe(0)
    } else if (heapMb !== null) expect.soft(heapMb, "memory: JS heap MB").toBeLessThanOrEqual(400)
  })
})
