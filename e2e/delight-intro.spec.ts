import type { Page, TestInfo } from "@playwright/test"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEW } from "./fixtures"
import { manifestOf } from "./probes/engine"
import { advance, ENDS, intro, introProjects, motionEngines, press, sampleMotion } from "./probes/intro"

const T0 = new Date("2026-12-14T00:00:00Z")
const FRAME_MS = 16

async function pausedClock(page: Page) {
  await page.clock.install({ time: T0 })
  await page.clock.pauseAt(new Date(T0.getTime() + 1000))
}

async function sendOne(page: Page, info: TestInfo, round: number) {
  const ui = intro(page)
  await advance(page, async () => (await ui.root.getAttribute("data-round")) === String(round) && (await ui.root.getAttribute("data-step")) === "ready")
  await press(ui.send, info)
}

test.describe("@delight", () => {
  test("DL1 off: the prompt shows whole at once, and Send breathes from the start", async ({ page, settings, browserName }, info) => {
    introProjects({ browserName }, info)
    const prompt = (await manifestOf(page, VIEW)).frames[0]!.F_Prompt
    await settings({ "delight.typing": false }, { tools: false, intro: true })
    const ui = intro(page)
    await expect(ui.root).toHaveAttribute("data-step", "ready")
    await expect(ui.chars).toHaveCount(0)
    await expect(ui.composer.locator('[data-part="prompt-text"]')).toHaveText(prompt)
    await expect(ui.glow).toHaveAttribute("data-breathing", "")
  })

  for (const glow of [true, false]) {
    test(`DL2 ${glow ? "on: the gradient glow" : "off: the ring"} breathes by opacity and scale, never by filter or box-shadow`, async ({ page, settings, browserName }, info) => {
      motionEngines({ browserName }, info)
      await settings({ "delight.glow": glow, "delight.typing": false }, { tools: false, intro: true })
      const ui = intro(page)
      await expect(ui.glow).toHaveAttribute("data-breathing", "", ENDS)
      await expect(ui.glow).toHaveAttribute("data-glow", glow ? "gradient" : "ring")
      const look = await ui.glow.evaluate((el) => {
        const s = getComputedStyle(el)
        return { image: s.backgroundImage, border: parseFloat(s.borderTopWidth), filter: s.filter }
      })
      if (glow) {
        expect(look.image).toContain("gradient")
        expect(look.filter).toBe(`blur(${DEFAULTS["delight.glowBlurPx"]}px)`)
      } else {
        expect(look.image).toBe("none")
        expect(look.border).toBeGreaterThan(0)
        expect(look.filter).toBe("none")
      }
      const motion = await sampleMotion(page)
      expect(motion.animated).not.toContain("boxShadow")
      expect(motion.animated).not.toContain("filter")
      expect(motion.changed.boxShadow, "box-shadow changes").toBe(0)
      expect(motion.changed.filter, "filter changes").toBe(0)
      expect(motion.changed.transform + motion.changed.opacity, "the glow breathes").toBeGreaterThan(0)
    })
  }

  for (const on of [true, false]) {
    test(`DL10 ${on ? "on: Thinking shimmers" : "off: Thinking holds still"}`, async ({ page, settings, browserName }, info) => {
      introProjects({ browserName }, info)
      await pausedClock(page)
      await settings({ "delight.thinking": on, "delight.typing": false }, { tools: false, intro: true })
      const ui = intro(page)
      await sendOne(page, info, 1)
      await advance(page, async () => (await ui.reply(1).getAttribute("data-stage")) === "thinking", { stepMs: FRAME_MS })
      const line = ui.root.locator('[data-part="reply-row"][data-round="1"] [data-part="thinking"]')
      await expect(line).toHaveText("Thinking")
      const shimmer = await line.evaluate((el) => [el, ...el.querySelectorAll("*")].some((n) => getComputedStyle(n).animationName === "shimmer"))
      expect(shimmer).toBe(on)
    })

    test(`DL11 ${on ? "on: the prompt flies in from the composer and its row grows in" : "off: the bubble and its row show in place"}, as the thread rises`, async ({ page, settings, browserName }, info) => {
      introProjects({ browserName }, info)
      await pausedClock(page)
      await settings({ "delight.rows": on, "delight.typing": false }, { tools: false, intro: true })
      await sendOne(page, info, 1)
      await sendOne(page, info, 2)
      const read = () =>
        page.evaluate(() => {
          const turn = document.querySelector('[data-part="turn"][data-round="2"]')!
          return {
            bubble: new DOMMatrix(getComputedStyle(turn.querySelector('[data-part="bubble"]')!).transform).isIdentity,
            fill: getComputedStyle(turn.querySelector('[data-layer="fill"]')!).opacity,
            row: getComputedStyle(turn.querySelector('[data-part="reply-row"]')!).opacity,
            y: new DOMMatrix(getComputedStyle(document.querySelector('[data-part="thread"] > div')!).transform).m42,
          }
        })
      const start = await read()
      expect(start.bubble, "the bubble starts in place").toBe(!on)
      expect(start.fill).toBe(on ? "0" : "1")
      expect(start.row).toBe(on ? "0" : "1")
      await page.clock.runFor(DEFAULTS["intro.flipMs"] / 2)
      expect((await read()).y, "the thread rises").toBeLessThan(start.y)
    })

    test(`DL12 ${on ? "on: from IN21's round the newest images smear and the thread and composer stretch and lean" : "off: the thread runs plain"}`, async ({ page, settings, browserName }, info) => {
      motionEngines({ browserName }, info)
      test.setTimeout(180_000)
      await pausedClock(page)
      await settings({ "delight.speedBlur": on, "delight.typing": false }, { tools: false, intro: true })
      await sendOne(page, info, 1)
      await sendOne(page, info, 2)
      const samples: { sent: number; smear: number; textBlur: number; y: number; thread: number[]; composer: number[] }[] = []
      await advance(
        page,
        async () => {
          const s = await page.evaluate(() => {
            const matrix = (el: Element) => {
              const m = new DOMMatrix(getComputedStyle(el).transform)
              return [m.a, m.b, m.c, m.d]
            }
            const box = document.querySelector<HTMLElement>('[data-part="thread"] > div')!
            const sending = [...document.querySelectorAll<HTMLElement>('[data-part="turn"]')].map((t) => Number(t.dataset.round))
            return {
              sent: Math.max(0, ...sending),
              smear: Math.max(0, ...[...box.querySelectorAll('[data-layer="smear"]')].map((el) => Number(getComputedStyle(el).opacity))),
              textBlur: Math.max(0, ...[...box.querySelectorAll('[data-part="bubble"]')].map((el) => parseFloat(getComputedStyle(el).filter.slice(5)) || 0)),
              y: new DOMMatrix(getComputedStyle(box).transform).m42,
              thread: matrix(document.querySelector('[data-part="thread"]')!),
              composer: matrix(document.querySelector('[data-part="composer"]')!),
              round: Number(document.querySelector<HTMLElement>('[data-part="intro"]')!.dataset.round),
            }
          })
          samples.push(s)
          return s.round >= 14
        },
        { stepMs: FRAME_MS, maxMs: 60_000 },
      )
      const identity = [1, 0, 0, 1]
      const before = samples.filter((s) => s.sent < DEFAULTS["intro.speedFrom"])
      expect(before.length).toBeGreaterThan(0)
      for (const s of before) {
        expect(s.smear, `round ${s.sent}: before IN21's round`).toBe(0)
        expect(s.thread).toEqual(identity)
        expect(s.composer).toEqual(identity)
      }
      const later = samples.filter((s) => s.sent >= DEFAULTS["intro.speedFrom"])
      if (!on) {
        for (const s of later) {
          expect(s.smear, `round ${s.sent}`).toBe(0)
          expect(s.textBlur, `round ${s.sent}`).toBe(0)
          expect(s.thread).toEqual(identity)
          expect(s.composer).toEqual(identity)
        }
        return
      }
      expect(Math.max(...later.map((s) => s.smear)), "the newest images smear").toBeGreaterThan(0.5)
      expect(Math.max(...later.map((s) => s.textBlur)), "the bubbles blur with the images").toBeGreaterThan(0.3)
      const samplesOf = (first: number, last: number) => later.flatMap((s, i) => {
        const prev = later[i - 1]
        return prev && s.sent >= first && s.sent <= last ? [Math.abs(s.y - prev.y)] : []
      })
      const early = samplesOf(5, 6)
      const fast = samplesOf(10, 13)
      expect(fast.filter((dy) => dy > 1).length / fast.length, "scrolling across frames, not just cutting to the next reply").toBeGreaterThan(0.65)
      expect(fast.reduce((a, b) => a + b) / fast.length).toBeGreaterThan(early.reduce((a, b) => a + b) / early.length)
      for (const part of ["thread", "composer"] as const) {
        const warped = later.map((s) => s[part]).filter((m) => m.some((v, i) => Math.abs(v - identity[i]!) > 1e-3))
        expect(warped.length, `the ${part} stretches and leans`).toBeGreaterThan(0)
        for (const [a, b, c, d] of warped) {
          // Leaning by θ keeps the verticals upright and tilts the horizontals, then the stretch s scales the height:
          // matrix(cos θ, sin θ, 0, s / cos θ).
          const lean = Math.atan2(b, a)
          expect(c).toBeCloseTo(0, 3)
          expect(Math.abs((lean * 180) / Math.PI)).toBeLessThanOrEqual(DEFAULTS["intro.leanMax"] + 1e-3)
          expect(d * Math.cos(lean)).toBeGreaterThanOrEqual(1 - 1e-3)
          expect(d * Math.cos(lean)).toBeLessThanOrEqual(DEFAULTS["intro.stretchMax"] + 1e-3)
        }
      }
    })
  }
})
