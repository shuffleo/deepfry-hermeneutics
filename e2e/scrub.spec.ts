import path from "node:path"
import { axisOf } from "../src/model/anchor"
import { anchorAt, startOf } from "../src/model/timeline"
import { expect, test, VIEWS } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { PERF_PROJECTS, runProbe, type ScrubResult } from "./probes/perf"
import { stillDistance } from "./probes/still"
import { randomRounds, SETTLE_MS, settledOn, timeline, timelineOf } from "./probes/timeline"

const PUBLIC = path.resolve(import.meta.dirname, "../public")
// The plan's bar for a settled frame against its still.
const DHASH_MAX = 4

test.describe("@scrub", () => {
  test("fifty random taps each settle on the tapped frame's still", async ({ page, open, media, browserName }, info) => {
    const touch = !!info.project.use.hasTouch
    const settle = browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default
    test.setTimeout(browserName === "webkit" ? 900_000 : 300_000)
    const e = engine(page)
    const t = timeline(page)
    await open()
    await e.ready()
    const { tl, rounds } = await timelineOf(page, media)
    const manifest = await manifestOf(page, VIEWS[media])
    const canvas = page.locator('[data-region="stage"] canvas')
    const picks = randomRounds(50, rounds, media === "image" ? 5 : 11)

    for (const [i, pick] of picks.entries()) {
      let r = pick
      if (touch) {
        // A tap lands on a tile the reel shows, so the walk picks among those.
        const shown = (await t.visibleTiles()).filter((v) => v !== (i === 0 ? 1 : picks[i - 1]))
        r = shown[pick % shown.length] as typeof pick
        picks[i] = r
        await t.tapTile(r)
      } else {
        const p = await t.stripPoint(r - 1, rounds)
        await page.mouse.move(p.x, p.y)
        await page.mouse.down()
        await page.mouse.up()
      }
      await settledOn(page, tl, r, settle)
      const { tier } = (await e.stage())!
      const still = path.join(PUBLIC, "media", manifest.frames[r - 1]!.F_Src[tier])
      expect(await stillDistance(await canvas.screenshot(), still), `tap ${i + 1}, R${r}: dHash distance from the ${tier} still`).toBeLessThanOrEqual(DHASH_MAX)
    }
  })

  test("a fast scrub races through the transitions between and lands on the tapped frame", async ({ page, open, settings, media, browserName }, info) => {
    const touch = !!info.project.use.hasTouch
    const e = engine(page)
    const t = timeline(page)
    // With skim off, a click on the strip fast-scrubs, as a tap on a reel tile does. The race to 37 is stretched from
    // 560 ms to 2 s, so even software Firefox beside another worker presents ten or more frames on the way.
    if (touch) await open()
    else await settings({ "skim.enabled": false, "dev.paneOpen": false, "scrub.tapPerFrameMs": 50, "scrub.tapMaxMs": 2000 })
    await e.ready()
    const { tl, rounds } = await timelineOf(page, media)
    await e.reset()

    let target = 37
    if (touch) {
      target = Math.max(...(await t.visibleTiles()))
      await t.tapTile(target)
    } else {
      const p = await t.stripPoint(target - 1, rounds)
      await page.mouse.click(p.x, p.y)
    }
    await settledOn(page, tl, target, browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default)
    if (touch) expect(await t.reelAxis(), "the reel lands with the frame under its playhead").toBeCloseTo(target - 1, 1)

    test.skip(browserName === "webkit", "software WebKit draws about one frame a second, too few to count the frames between")
    // The frame rate at the default timing is the tap-scrub perf predicate's to judge. Here the stage only has to move
    // forward through frames between, where a cut would show none.
    const shown = (await e.presented()).map((f) => f.shown)
    expect(shown, "the race only moves forward").toEqual([...shown].sort((a, b) => a - b))
    const between = new Set(shown.map((at) => anchorAt(tl, at).round).filter((r) => r > 1 && r < target))
    expect(between.size, "rounds the stage passed through on the way").toBeGreaterThanOrEqual(3)
  })

  test("the Slider's keys fast-scrub to the frame they step to", async ({ page, open, media, browserName }) => {
    const e = engine(page)
    const t = timeline(page)
    await open()
    await e.ready()
    const { tl } = await timelineOf(page, media)
    const settle = browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default
    await t.slider.focus()
    for (const [key, r] of [
      ["PageUp", 11],
      ["ArrowRight", 12],
      ["End", 50],
      ["PageDown", 40],
      ["Home", 1],
    ] as const) {
      await page.keyboard.press(key)
      await settledOn(page, tl, r, settle)
      await expect(t.slider).toHaveAttribute("aria-valuetext", new RegExp(`^Frame ${r} of 50,`))
    }
  })

  test("a tap during playback keeps playing from the tapped frame", async ({ page, open, media }, info) => {
    const touch = !!info.project.use.hasTouch
    const e = engine(page)
    const t = timeline(page)
    await open()
    await e.ready()
    const { tl, rounds } = await timelineOf(page, media)
    const play = page.getByRole("button", { name: "Play" })
    if (touch) await play.tap()
    else await play.click()
    await expect.poll(async () => (await e.position()).tag).toBe("playing")

    let target = 20
    if (touch) {
      target = Math.max(...(await t.visibleTiles()))
      await t.tapTile(target)
    } else {
      const p = await t.stripPoint(target - 1, rounds)
      await page.mouse.move(p.x, p.y)
      await page.mouse.down()
      await page.mouse.up()
    }
    await expect
      .poll(async () => {
        const { tag, at } = await e.position()
        return { tag, past: at > startOf(tl, target), within: at < startOf(tl, target + 1) }
      }, { timeout: SETTLE_MS.webkit })
      .toEqual({ tag: "playing", past: true, within: true })
    await expect(play).toHaveAttribute("aria-pressed", "true")
  })

  test("the playhead follows playback: along the strip, or with the reel moving under it", async ({ page, open, media }, info) => {
    const touch = !!info.project.use.hasTouch
    const e = engine(page)
    const t = timeline(page)
    await open()
    await e.ready()
    const { tl, rounds } = await timelineOf(page, media)
    await e.send({ type: "PLAY" })
    await expect.poll(async () => (await e.position()).at, { timeout: SETTLE_MS.webkit }).toBeGreaterThan(startOf(tl, 2))
    await e.send({ type: "PAUSE" })
    const axis = axisOf(anchorAt(tl, (await e.position()).at))
    if (touch) {
      // Scroll positions are whole pixels in WebKit, so the reel is within a pixel of the playhead.
      const tile = await t.tileWidth()
      await expect.poll(async () => Math.abs((await t.reelAxis()) - axis) * tile, { message: "pixels between the reel and the playhead" }).toBeLessThanOrEqual(1)
    } else {
      const want = (await t.stripPoint(axis, rounds)).x
      await expect
        .poll(async () => {
          const b = (await page.locator('[data-part="playhead"]').boundingBox())!
          return Math.abs(b.x + b.width / 2 - want)
        })
        .toBeLessThanOrEqual(1)
    }
  })

  test("a drag along the strip scrubs live and settles on the nearest frame at release", async ({ page, open, media, browserName }, info) => {
    test.skip(!!info.project.use.hasTouch, "the strip is the fine pointer's timeline")
    const e = engine(page)
    const t = timeline(page)
    await open()
    await e.ready()
    const { tl, rounds } = await timelineOf(page, media)
    const from = await t.stripPoint(9, rounds)
    const to = await t.stripPoint(20.3, rounds)
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 12 })
    await expect
      .poll(async () => {
        const { tag, at } = await e.position()
        return { tag, axis: axisOf(anchorAt(tl, at)) }
      })
      .toEqual({ tag: "scrubbing", axis: expect.closeTo(to.axis, 3) })
    await expect(page.locator('[data-part="skimmer"]'), "a drag ends the skim").toBeHidden()
    await page.mouse.up()
    await settledOn(page, tl, Math.round(to.axis) + 1, browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default)
  })
})

// tap-scrub, drag-scrub and settle through the probe page, which Leo also runs on his devices.
test.describe("@perf", () => {
  test("tap-scrub, drag-scrub and settle", async ({ page, media }, info) => {
    test.skip(!PERF_PROJECTS.some((p) => info.project.name.startsWith(`${p}:`)), "perf runs on the perf projects")
    test.setTimeout(330_000)
    const run = await runProbe<ScrubResult>(page, `scrub-${media}`, { throttle: info.project.name.startsWith("touch-throttled:") })
    await info.attach(`perf-scrub-${info.project.name.replace(":", "-")}.json`, { body: JSON.stringify(run, null, 2), contentType: "application/json" })
    const { tap, drag, settle } = run.play
    const phone = run.touch
    const ms = phone ? 80 : 50
    const fps = phone ? 24 : 30
    expect.soft(tap.firstFrameP95Ms, "tap-scrub: first frame toward the target, p95").toBeLessThanOrEqual(ms)
    expect.soft(tap.minFps, "tap-scrub: distinct frames per second").toBeGreaterThanOrEqual(fps)
    expect.soft(tap.maxHoldMs, "tap-scrub: longest held frame").toBeLessThanOrEqual(100)
    expect.soft(tap.late, "tap-scrub: taps not on their still by the scrub's duration plus 100 ms").toBe(0)
    expect.soft(tap.offTarget, "tap-scrub: taps that landed elsewhere").toBe(0)
    for (const [speed, r] of Object.entries({ slow: drag.slow, fast: drag.fast, skim: drag.skim })) {
      expect.soft(r.p95DelayMs, `drag-scrub ${speed}: p95 input to frame`).toBeLessThanOrEqual(ms)
      expect.soft(r.blank, `drag-scrub ${speed}: blank frames`).toBe(0)
    }
    expect.soft(drag.slow.fps, "drag-scrub: distinct frames per second, steady drag").toBeGreaterThanOrEqual(fps)
    expect.soft(drag.slow.thumbShare, "drag-scrub: thumb share at the slow speed").toBeLessThanOrEqual(0.1)
    expect.soft(settle.dragMs - settle.idleMs, "settle: pointer up to the still, past scrub.idleMs").toBeLessThanOrEqual(phone ? 150 : 100)
    expect.soft(settle.wheelMs - settle.idleMs, "settle: last wheel event to the still, past scrub.idleMs").toBeLessThanOrEqual(phone ? 150 : 100)
  })
})
