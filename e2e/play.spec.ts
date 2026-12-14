import { buildTimeline, frameNumber, startOf, VIDEO_FRAME_MS } from "../src/model/timeline"
import { expect, test, VIEWS } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { PERF_PROJECTS, runProbe } from "./probes/perf"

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
        // Elapsed time is read at the clock's own tick, so a busy main thread between ticks does not count against it.
        const { at, tag, now } = engine.position()
        const drawn = engine.presented().at(-1)!.requested
        return { at, tag, drawn, elapsed: now - started.ts, lcd: document.querySelector('[data-part="lcd"] [data-kit="lcd-lit"]')!.textContent }
      })

    if (media === "image") await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    await press()
    await expect(play).toHaveAttribute("aria-pressed", "true")
    if (media === "image") await page.clock.runFor(6000)
    else {
      await page.waitForTimeout(6000)
      // On a loaded machine the clock's last tick can trail the wall clock, so the 6 s count to a tick of its own.
      await expect.poll(async () => (await read()).elapsed, { intervals: [16] }).toBeGreaterThanOrEqual(6000)
    }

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
    await expect(page.getByRole("tooltip", { name: "Play" })).toContainText("Play")
    await play.click()
    await expect(play).toHaveAttribute("data-pressed", "")
    await play.click()
    await expect(play).not.toHaveAttribute("data-pressed")
  })
})

// The baseline for pr-05 onward: one full play through the probe page, which Leo also runs on his devices.
test.describe("@perf", () => {
  test("one full play: stall, seam and memory", async ({ page, media }, info) => {
    test.skip(!PERF_PROJECTS.some((p) => info.project.name.startsWith(`${p}:`)), "perf runs on the perf projects")
    test.setTimeout(330_000)
    const run = await runProbe(page, `play-${media}`, { throttle: info.project.name.startsWith("touch-throttled:") })
    const total = buildTimeline((await manifestOf(page, VIEWS[media])).transitions).total
    await info.attach(`perf-${info.project.name.replace(":", "-")}.json`, { body: JSON.stringify(run, null, 2), contentType: "application/json" })
    const { play, heapMb } = run
    expect.soft(play.refused, "play() refused").toBe(false)
    expect.soft(play.endedAt, "played to the end").toBeGreaterThanOrEqual(total)
    expect.soft(play.stall, "stall: waiting, stalled and underruns").toMatchObject({ waiting: 0, stalled: 0, underruns: 0 })
    expect.soft(play.seam.gapsOver62ms, "seam: gaps over 1.5 frames").toBe(0)
    expect.soft(play.seam.blank, "seam: blank frames").toBe(0)
    if (run.touch) {
      expect.soft(play.memory.decodedMb, "memory: decoded MB").toBeLessThanOrEqual(300)
      expect.soft(play.memory.contextLosses, "memory: context losses").toBe(0)
    } else if (heapMb !== null) expect.soft(heapMb, "memory: JS heap MB").toBeLessThanOrEqual(400)
  })
})
