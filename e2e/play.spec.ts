import { anchorAt, FRAME_TOLERANCE_MS, startOf } from "../src/model/timeline"
import { DEFAULTS } from "../src/settings/file"
import { expect, expectNoSoundControls, pressSpace, soundsStarted, test, VIEW } from "./fixtures"
import { engine, manifestOf, timelineFor, type PresentedFrame } from "./probes/engine"
import { PERF_PROJECTS, runProbe, type FadeResult } from "./probes/perf"

test.describe("@play", () => {
  test("programmatic playback turns the wheel without starting audio", async ({ page, open }) => {
    const e = engine(page)
    await page.clock.install()
    await open()
    await e.ready()
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    await e.send({ type: "PLAY" })
    await page.clock.runFor(2500)
    await expect(page.getByRole("slider", { name: "Frames" })).not.toHaveAttribute("aria-valuenow", "1")
    expect(await soundsStarted(page)).toEqual([])
  })

  // On page.clock, so the 6 s are exact.
  test("Space plays for 6 s with the page wheel on the playhead, and a second press stops it", async ({ page, open }) => {
    const e = engine(page)
    await page.clock.install()
    await open()
    await e.ready()
    const tl = timelineFor(await manifestOf(page, VIEW))
    const read = () =>
      page.evaluate(() => {
        const engine = window.__hkEngine!
        const started = engine.transport().findLast((t) => t.type === "play")!
        // Elapsed time is read at the clock's own tick, so a busy main thread between ticks does not count against it.
        const { at, tag, now } = engine.position()
        const drawn = engine.presented().at(-1)!.requested
        return { at, tag, drawn, elapsed: now - started.ts, wheel: document.querySelector('[role="slider"][aria-label="Frames"]')!.getAttribute("aria-valuenow") }
      })

    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    await pressSpace(page)
    await page.clock.runFor(6000)

    const playing = await read()
    expect(playing.tag).toBe("playing")
    expect(Math.abs(playing.at - playing.elapsed), "playhead against elapsed time").toBeLessThanOrEqual(FRAME_TOLERANCE_MS)
    expect(Math.abs(playing.drawn - playing.at), "the stage keeps up with the playhead").toBeLessThanOrEqual(FRAME_TOLERANCE_MS)
    expect(playing.at).toBeGreaterThanOrEqual(startOf(tl, 6) - FRAME_TOLERANCE_MS)
    expect(playing.wheel).toBe(String(anchorAt(tl, playing.at).round))

    await pressSpace(page)
    const stopped = await read()
    expect(stopped.tag).toBe("paused")
    const pause = (await e.transport()).findLast((t) => t.type === "pause")!
    const play0 = (await e.transport()).findLast((t) => t.type === "play")!
    expect(Math.abs(stopped.at - (pause.ts - play0.ts)), "stopped within one frame of the press").toBeLessThanOrEqual(FRAME_TOLERANCE_MS)

    await page.clock.runFor(1000)
    const later = await read()
    expect(later.at, "the clock stays stopped").toBe(stopped.at)
    expect(later.wheel).toBe(String(anchorAt(tl, later.at).round))
    await expectNoSoundControls(page)
  })

  test("frame clicks continue past the Space gesture, and turning the stopped wheel still clicks", async ({ page, open }) => {
    const e = engine(page)
    await page.clock.install()
    await open()
    await e.ready()
    const wheel = page.getByRole("slider", { name: "Frames" })
    await expect(wheel).toHaveAttribute("aria-valuenow", "1")

    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    await pressSpace(page)
    await expect.poll(async () => (await e.position()).tag).toBe("playing")
    await page.clock.runFor(6500)
    await expect(wheel, "playback turned the drum").not.toHaveAttribute("aria-valuenow", "1")
    expect((await soundsStarted(page)).some((since) => since > 5000), "playback still clicks after five seconds").toBe(true)

    await pressSpace(page)
    await expect.poll(async () => (await e.position()).tag).toBe("paused")
    const stopped = (await soundsStarted(page)).length
    const before = Number(await wheel.getAttribute("aria-valuenow"))
    await wheel.focus()
    await page.keyboard.press("ArrowRight")
    await page.clock.runFor(1000)
    await expect(wheel, "the visitor's turn").toHaveAttribute("aria-valuenow", String(before + 1))
    expect((await soundsStarted(page)).length, "a turn the visitor makes ticks").toBeGreaterThan(stopped)
  })

  // TR7, MD1, MD2: each frame holds play.frameMs and the next crossfades in over image.fadeMs from its start.
  test("playback holds each frame play.frameMs: frame 03 is fully shown at 2000 ms + image.fadeMs, and half way through the crossfade the mix is even", async ({ page, open }) => {
    const e = engine(page)
    const frameMs = DEFAULTS["play.frameMs"]
    const fadeMs = DEFAULTS["image.fadeMs"]
    await page.clock.install()
    await open()
    await e.ready()
    const tl = timelineFor(await manifestOf(page, VIEW))
    expect(startOf(tl, 3), "frame 03 starts after two holds").toBe(2000)
    expect(frameMs).toBe(1000)

    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000)
    await e.reset()
    await pressSpace(page)
    await page.clock.runFor(startOf(tl, 3) + fadeMs + 100)
    await pressSpace(page)

    const frames = (await e.presented()).filter((f) => f.requested > 0)
    const weight = (f: PresentedFrame, r: number) => f.layers.find((l) => l.round === r)?.weight ?? 0
    // A frame drawn while frame 02 holds shows it alone.
    for (const f of frames.filter((f) => f.requested >= startOf(tl, 2) + fadeMs && f.requested < startOf(tl, 3))) {
      expect(f.layers, `at ${f.requested} ms frame 02 holds`).toEqual([{ round: 2, weight: 1 }])
    }
    // Half way through the crossfade into frame 03, the eased mix crosses one half.
    const fading = frames.filter((f) => f.requested > startOf(tl, 3) && f.requested < startOf(tl, 3) + fadeMs)
    expect(fading.length, "frames drawn during the crossfade").toBeGreaterThan(2)
    const half = startOf(tl, 3) + fadeMs / 2
    const before = fading.filter((f) => f.requested <= half).at(-1)!
    const after = fading.find((f) => f.requested >= half)!
    expect(weight(before, 3), `frame 03's share at ${before.requested} ms`).toBeLessThanOrEqual(0.5)
    expect(weight(after, 3), `frame 03's share at ${after.requested} ms`).toBeGreaterThanOrEqual(0.5)
    for (const f of fading) expect(weight(f, 2) + weight(f, 3), `the mix at ${f.requested} ms adds up`).toBeCloseTo(1, 5)
    for (let i = 1; i < fading.length; i++) expect(weight(fading[i]!, 3)).toBeGreaterThanOrEqual(weight(fading[i - 1]!, 3))
    // By its start plus image.fadeMs, frame 03 is on its own.
    const full = frames.find((f) => f.requested >= startOf(tl, 3) + fadeMs)!
    expect(full, `at ${full.requested} ms`).toMatchObject({ source: "still", layers: [{ round: 3, weight: 1 }] })
  })

  test("the default Play/Stop key uses the same playback state as Space", async ({ page, open }, info) => {
    await open()
    await expect(page.getByRole("navigation", { name: "Frames" })).toBeVisible()
    await expect(page.getByRole("button", { name: /^(Previous|Next) frame$/ })).toHaveCount(0)

    const play = page.locator('[data-part="transport-key"]')
    await expect(play).toHaveAccessibleName("Play")
    await expect(play).toHaveAttribute("aria-keyshortcuts", "Space")
    const e = engine(page)
    await e.ready()
    await (info.project.use.hasTouch ? play.tap() : play.click())
    await expect(play).toHaveAccessibleName("Stop")
    await expect(play).toHaveAttribute("aria-pressed", "true")
    await expect.poll(async () => (await e.position()).tag).toBe("playing")
    await (info.project.use.hasTouch ? play.tap() : play.click())
    await expect(play).toHaveAttribute("aria-pressed", "false")
  })

  test("the transport key's tooltip names its Space shortcut", async ({ page, settings }, info) => {
    test.skip(!!info.project.use.hasTouch, "a touch screen has no hover")
    await settings({ "play.touchKey": true }, { tools: false })
    await engine(page).ready()
    const play = page.getByRole("button", { name: "Play", exact: true })
    await play.hover()
    await expect(play).toHaveAttribute("aria-keyshortcuts", "Space")
    // The kit formats the same shortcut according to the host platform.
    await expect(page.getByRole("tooltip").filter({ hasText: "Play" })).toContainText(/Space|␣/)
  })
})

// The baseline for pr-05 onward: one full play through the probe page, which Leo also runs on his devices.
test.describe("@perf", () => {
  test("one full play: stall, seam and memory", async ({ page }, info) => {
    test.skip(!PERF_PROJECTS.includes(info.project.name), "perf runs on the perf projects")
    test.setTimeout(330_000)
    const run = await runProbe(page, "play", { throttle: info.project.name === "touch-throttled" })
    const total = timelineFor(await manifestOf(page, VIEW)).total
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

  test("fade: the crossfades during playback", async ({ page }, info) => {
    test.skip(!PERF_PROJECTS.includes(info.project.name), "perf runs on the perf projects")
    test.setTimeout(330_000)
    const run = await runProbe<FadeResult>(page, "fade", { throttle: info.project.name === "touch-throttled" })
    await info.attach(`perf-fade-${info.project.name}.json`, { body: JSON.stringify(run, null, 2), contentType: "application/json" })
    const fade = run.play
    expect.soft(fade.fadeFrames, "fade: frames presented during crossfades").toBeGreaterThan(0)
    expect.soft(fade.gapsOver25ms, "fade: gaps over 25 ms during a crossfade").toBe(0)
    expect.soft(fade.blank, "fade: blank frames").toBe(0)
    expect.soft(fade.lumaOff, "fade: frames darker or brighter than the stills either side").toBe(0)
  })
})
