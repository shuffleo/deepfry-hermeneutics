import path from "node:path"
import { axisOf } from "../src/model/anchor"
import { anchorAt, startOf } from "../src/model/timeline"
import { demoPageFor, expect, test, VIEW } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { stillDistance } from "./probes/still"
import { randomRounds, SETTLE_MS, settledOn, timeline, timelineOf } from "./probes/timeline"

const PREVIEW = path.resolve(import.meta.dirname, "../dist")
// The plan's bar for a settled frame against its still.
const DHASH_MAX = 4

// TL7: the strip and the reel scrub on /demo/ only.
test.describe("@demo @scrub", () => {
  test("fifty random taps each settle on the tapped frame's still", async ({ page, demo, browserName }, info) => {
    const touch = !!info.project.use.hasTouch
    const settle = browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default
    test.setTimeout(browserName === "webkit" ? 900_000 : 300_000)
    const e = engine(page)
    const t = timeline(page)
    await demo(demoPageFor(info), { settings: { "vcr.enabled": false } })
    await e.ready()
    const { tl, rounds } = await timelineOf(page)
    const manifest = await manifestOf(page, VIEW)
    const canvas = page.locator('[data-region="stage"] canvas[data-part="stage-canvas"]')
    const picks = randomRounds(50, rounds, 5)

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
      const still = path.join(PREVIEW, "media", manifest.frames[r - 1]!.F_Src[tier])
      expect(await stillDistance(await canvas.screenshot(), still), `tap ${i + 1}, R${r}: dHash distance from the ${tier} still`).toBeLessThanOrEqual(DHASH_MAX)
    }
  })

  test("a fast scrub races through the transitions between and lands on the tapped frame", async ({ page, demo, browserName }, info) => {
    const touch = !!info.project.use.hasTouch
    const e = engine(page)
    const t = timeline(page)
    // With skim off, a click on the strip fast-scrubs, as a tap on a reel tile does. The race to 37 is stretched from
    // 560 ms to 2 s, so even software Firefox beside another worker presents ten or more frames on the way.
    if (touch) await demo(demoPageFor(info))
    else await demo("/demo/", { demo: { "skim.enabled": false, "scrub.tapPerFrameMs": 50, "scrub.tapMaxMs": 2000 } })
    await e.ready()
    const { tl, rounds } = await timelineOf(page)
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

  test("the Slider's keys fast-scrub to the frame they step to", async ({ page, demo, browserName }, info) => {
    const e = engine(page)
    const t = timeline(page)
    await demo(demoPageFor(info))
    await e.ready()
    const { tl, rounds } = await timelineOf(page)
    const settle = browserName === "webkit" ? SETTLE_MS.webkit : SETTLE_MS.default
    await t.slider.focus()
    for (const [key, r] of [
      ["PageUp", 11],
      ["ArrowRight", 12],
      ["End", rounds],
      ["PageDown", rounds - 10],
      ["Home", 1],
    ] as const) {
      await page.keyboard.press(key)
      await settledOn(page, tl, r, settle)
      await expect(t.slider).toHaveAttribute("aria-valuetext", new RegExp(`^Frame ${r} of ${rounds},`))
    }
  })

  test("a tap during playback keeps playing from the tapped frame", async ({ page, demo }, info) => {
    const touch = !!info.project.use.hasTouch
    const e = engine(page)
    const t = timeline(page)
    await demo(demoPageFor(info))
    await e.ready()
    const { tl, rounds } = await timelineOf(page)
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
    // Playback leaves the tapped frame after one frame's hold, so the poll samples often enough to catch it there. The
    // playhead moves once a frame is drawn, about once a second in software WebKit on CI, so it can read the tapped
    // frame's start and then the next frame.
    await expect
      .poll(async () => {
        const { tag, at } = await e.position()
        return { tag, from: at >= startOf(tl, target), within: at < startOf(tl, target + 1) }
      }, { timeout: SETTLE_MS.webkit, intervals: [50] })
      .toEqual({ tag: "playing", from: true, within: true })
    await expect(play).toHaveAttribute("aria-pressed", "true")
  })

  test("the playhead follows playback: along the strip, or with the reel moving under it", async ({ page, demo }, info) => {
    const touch = !!info.project.use.hasTouch
    const e = engine(page)
    const t = timeline(page)
    await demo(demoPageFor(info))
    await e.ready()
    const { tl, rounds } = await timelineOf(page)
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

  test("a drag along the strip scrubs live and settles on the nearest frame at release", async ({ page, demo, browserName }, info) => {
    test.skip(!!info.project.use.hasTouch, "the strip is the fine pointer's timeline")
    const e = engine(page)
    const t = timeline(page)
    await demo(demoPageFor(info))
    await e.ready()
    const { tl, rounds } = await timelineOf(page)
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
