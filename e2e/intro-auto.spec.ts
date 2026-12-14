import type { Page, TestInfo } from "@playwright/test"
import { AUTO_TEXT, doneText } from "../src/app/intro/machine"
import { round } from "../src/model/types"
import { staticRamp } from "../src/motion/theatre"
import { typingSchedule } from "../src/motion/typing"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEW } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { advance, expectEditorOnFrame01, imageName, intro, introProjects, press, recordIntro } from "./probes/intro"
import { crop, grayOf, outro, spread } from "./probes/outro"
import { PERF_PROJECTS, throttle } from "./probes/perf"

const T0 = new Date("2026-12-14T00:00:00Z")
const FRAME_MS = 16
const FIRST_AUTO = 3

async function pausedClock(page: Page) {
  await page.clock.install({ time: T0 })
  await page.clock.pauseAt(new Date(T0.getTime() + 1000))
}

// Every text the live region speaks, with the page's clock at the time.
async function recordLive(page: Page) {
  await page.addInitScript(() => {
    const said: { text: string; t: number }[] = []
    ;(window as unknown as { __said: typeof said }).__said = said
    new MutationObserver(() => {
      const el = document.querySelector('[data-part="intro"] [role="status"]')
      const text = el?.textContent ?? ""
      if (text && text !== said.at(-1)?.text) said.push({ text, t: performance.now() })
    }).observe(document, { subtree: true, childList: true, characterData: true })
  })
  return () => page.evaluate(() => [...(window as unknown as { __said: { text: string; t: number }[] }).__said])
}

// Each reply as it enters the page, and whether its thumb had loaded by then. A reply whose thumb loads after it
// shows paints an empty box first, too briefly for a pixel probe to be sure of catching.
async function recordArrivals(page: Page) {
  await page.addInitScript(() => {
    const arrived: { round: number; loaded: boolean }[] = []
    ;(window as unknown as { __arrived: typeof arrived }).__arrived = arrived
    new MutationObserver((records) => {
      for (const node of records.flatMap((r) => [...r.addedNodes])) {
        if (!(node instanceof HTMLElement)) continue
        const replies = node.matches('[data-part="reply"]') ? [node] : [...node.querySelectorAll<HTMLElement>('[data-part="reply"]')]
        for (const reply of replies) {
          const thumb = reply.querySelector<HTMLImageElement>('img[data-layer="thumb"]')
          arrived.push({ round: Number(reply.dataset.round), loaded: !!thumb && thumb.complete && thumb.naturalWidth > 0 })
        }
      }
    }).observe(document, { subtree: true, childList: true })
  })
  return () => page.evaluate(() => [...(window as unknown as { __arrived: { round: number; loaded: boolean }[] }).__arrived])
}

// Sends rounds 1 and 2 by hand, as soon as each prompt has typed out.
async function sendTwo(page: Page, info: TestInfo) {
  const ui = intro(page)
  for (const r of [1, 2]) {
    await advance(page, async () => (await ui.root.getAttribute("data-round")) === String(r) && (await ui.root.getAttribute("data-step")) === "ready")
    await press(ui.send, info)
  }
}

// IN7's typing time for an auto round's prompt: IN2's schedule at double speed.
function typedMs(prompt: string) {
  const c = { cps: DEFAULTS["intro.typeCps"] * 2, jitter: DEFAULTS["intro.typeJitter"], punctMs: DEFAULTS["intro.typePunctMs"] / 2, seed: DEFAULTS["intro.typeSeed"] }
  return typingSchedule(prompt, c).reduce((a, b) => a + b, 0)
}

test.describe("@intro auto", () => {
  test.beforeEach(introProjects)

  test("rounds 3 to 50 send on their own, in order, on Theatre's ramp, each bubble filled, and the live region speaks twice", async ({ page, openIntro }, info) => {
    test.setTimeout(info.project.use.browserName === "webkit" ? 600_000 : 300_000)
    const m = await manifestOf(page, VIEW)
    const last = m.view.V_Rounds
    const rec = await recordIntro(page)
    const said = await recordLive(page)
    const arrivals = await recordArrivals(page)
    await pausedClock(page)
    await openIntro()
    const ui = intro(page)
    await sendTwo(page, info)
    await advance(page, async () => (await ui.root.getAttribute("data-round")) === String(FIRST_AUTO))
    await expect(ui.root).toHaveAttribute("data-auto", "")

    // One pixel probe per auto round's reply as its develop starts, and per bubble once it is wholly in view: the
    // bubble shows text and the reply an image. From IN21's round the thread glides behind the fastest rounds, so a
    // bubble can still be below the composer when its reply starts.
    const probed = new Set<number>()
    const bubbles = new Set<number>()
    const empty: string[] = []
    const probeEngine = info.project.use.browserName !== "webkit"
    // A reply starts its develop once its send has landed and before the next send, so it is the newest turn then.
    for (let t = 0; t < 120_000; t += FRAME_MS) {
      const state = await page.evaluate(() => {
        const top = document.querySelector('[data-part="thread"]')!.getBoundingClientRect().top
        const bottom = document.querySelector('[data-part="composer"]')!.getBoundingClientRect().top
        return {
          phase: document.querySelector<HTMLElement>('[data-part="intro"]')?.dataset.phase,
          started: [...document.querySelectorAll<HTMLElement>('[data-part="reply"]:is([data-revealing], [data-developed])')].map((el) => Number(el.dataset.round)),
          inView: [...document.querySelectorAll<HTMLElement>('[data-part="turn"]')]
            .filter((turn) => {
              const r = turn.querySelector('[data-part="bubble"]')!.getBoundingClientRect()
              return r.top >= top && r.bottom <= bottom
            })
            .map((turn) => Number(turn.dataset.round)),
        }
      })
      const newest = Math.max(0, ...state.started)
      const fresh = state.inView.filter((r) => r >= FIRST_AUTO && !bubbles.has(r))
      const reply = newest >= FIRST_AUTO && !probed.has(newest)
      if (reply) probed.add(newest)
      for (const r of fresh) bubbles.add(r)
      if (probeEngine && (reply || fresh.length)) {
        const shot = await grayOf(await page.screenshot({ scale: "css", animations: "allow" }))
        for (const r of fresh) {
          const box = await page.locator(`[data-part="turn"][data-round="${r}"] [data-part="bubble"]`).boundingBox()
          if (spread(crop(shot, box!, 2)) < 0.03) empty.push(`round ${r}: bubble`)
        }
        if (reply) {
          const box = await page.locator(`[data-part="turn"][data-round="${newest}"] [data-part="reply"]`).boundingBox()
          const view = page.viewportSize()!
          const shown = { ...box!, y: Math.max(0, box!.y), height: Math.min(view.height, box!.y + box!.height) - Math.max(0, box!.y) }
          if (shown.height > 24 && spread(crop(shot, shown, 2)) < 0.03) empty.push(`round ${newest}: reply`)
        }
      }
      if (state.phase !== "intro") break
      await page.clock.runFor(FRAME_MS)
    }
    expect(empty).toEqual([])
    const autoRounds = Array.from({ length: last - FIRST_AUTO + 1 }, (_, i) => i + FIRST_AUTO)
    expect([...probed].sort((a, b) => a - b)).toEqual(autoRounds)
    // From IN21's round the glide skips whole turns when it falls more than one behind, and on a small screen a
    // skipped turn's bubble can leave the view within a frame. Before that round, and on the last, where the thread
    // comes to rest, each bubble comes wholly into view.
    const resting = autoRounds.filter((r) => r < DEFAULTS["intro.speedFrom"] || r === last)
    expect(resting.filter((r) => !bubbles.has(r)), "bubbles that never came wholly into view").toEqual([])
    const arrived = await arrivals()
    expect(new Set(arrived.map((a) => a.round)).size, "every round's reply arrived").toBe(last)
    expect(arrived.filter((a) => !a.loaded).map((a) => a.round), "replies that showed before their thumb had loaded").toEqual([])

    // In order, one image per round.
    const names = await ui.root.getByRole("img").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")))
    expect(names).toEqual(m.frames.map(imageName))

    // From the start of the auto rounds to round 50's send: Theatre's intervals, clamped to IN12's floor, plus IN7's
    // typing in the rounds that still type.
    const steps = await rec.steps()
    const start = steps.find((s) => s.round === String(FIRST_AUTO))!.t
    // A cut send develops in the same task, so the recorder may read "developing" for it.
    const end = steps.find((s) => s.round === String(last) && (s.step === "sending" || s.step === "developing"))!.t
    let expectedMs = 0
    for (let r = FIRST_AUTO; r <= last; r++) {
      expectedMs += Math.max(DEFAULTS["intro.minIntervalMs"], Math.round(staticRamp(r).intervalMs))
      if (r <= DEFAULTS["intro.autoTypeUntil"]) expectedMs += typedMs(m.frames[r - 1]!.F_Prompt)
    }
    expect(Math.abs(end - start - expectedMs) / expectedMs, `${Math.round(end - start)} ms against ${Math.round(expectedMs)}`).toBeLessThanOrEqual(0.1)

    // The two manual sends, then exactly two more: the start of the auto rounds and the end.
    const texts = (await said()).filter((s) => s.t >= start).map((s) => s.text)
    expect(texts).toEqual([AUTO_TEXT, doneText(round(last))])
  })

  test("the round counter ticks with each send and hides from screen readers", async ({ page, openIntro }, info) => {
    test.setTimeout(180_000)
    await pausedClock(page)
    await openIntro()
    const ui = intro(page)
    const counter = ui.root.locator('[data-part="round-counter"]')
    await expect(counter).toHaveAttribute("aria-hidden", "true")
    await expect(counter).toHaveAttribute("data-value", "01")
    await sendTwo(page, info)
    const seen: string[] = []
    await advance(
      page,
      async () => {
        const v = (await counter.getAttribute("data-value")) ?? ""
        if (v !== seen.at(-1)) seen.push(v)
        return v === "12"
      },
      { stepMs: FRAME_MS, maxMs: 60_000 },
    )
    expect(seen.slice(seen.indexOf("03"))).toEqual(["03", "04", "05", "06", "07", "08", "09", "10", "11", "12"])
  })

  test("under reduced motion the auto rounds keep a fixed 400 ms interval and the thread jumps", async ({ page, openIntro }, info) => {
    test.setTimeout(240_000)
    await page.emulateMedia({ reducedMotion: "reduce" })
    const rec = await recordIntro(page)
    await pausedClock(page)
    await openIntro()
    const ui = intro(page)
    await sendTwo(page, info)
    // The thread's offset at every frame: under reduced motion each send moves it once, with nothing in between.
    const offsets: string[] = []
    await advance(
      page,
      async () => {
        const y = await page.locator('[data-part="thread"] > div').evaluate((el) => getComputedStyle(el).transform)
        if (y !== offsets.at(-1)) offsets.push(y)
        return Number(await ui.root.getAttribute("data-round")) >= 12
      },
      { stepMs: FRAME_MS, maxMs: 60_000 },
    )
    const steps = await rec.steps()
    const sentAt = (r: number) => steps.find((s) => s.round === String(r + 1))!.t
    for (let r = 4; r <= 10; r++) expect(Math.abs(sentAt(r) - sentAt(r - 1) - 400), `round ${r}`).toBeLessThanOrEqual(FRAME_MS)
    expect(offsets.length, "one jump per send").toBeLessThanOrEqual(12)
  })
})

test.describe("@perf", () => {
  test.beforeEach(({ browserName }, info) => {
    const device = info.project.name
    info.skip(!PERF_PROJECTS.includes(device) || browserName !== "chromium", "throttles come from Chromium's CDP")
  })

  test("drops at most 2% of frames over rounds 7 to 47, and the editor is ready after the landing", async ({ page, openIntro }, info) => {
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
    const from = rounds.find((r) => r.round === 8)!.t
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
