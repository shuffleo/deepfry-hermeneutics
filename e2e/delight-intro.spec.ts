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
            y: document.querySelector('[data-part="thread"]')!.scrollTop,
          }
        })
      const start = await read()
      expect(start.bubble, "the bubble starts in place").toBe(!on)
      expect(start.fill).toBe(on ? "0" : "1")
      expect(start.row).toBe(on ? "0" : "1")
      await page.clock.runFor(DEFAULTS["intro.flipMs"] / 2)
      expect((await read()).y, "the thread rises").toBeGreaterThan(start.y)
    })

    test(`DL12 ${on ? "softens the moving images and bubbles" : "leaves the moving images and bubbles sharp"}`, async ({ page, settings }, info) => {
      test.setTimeout(180_000)
      await pausedClock(page)
      await settings({ "delight.speedBlur": on, "delight.typing": false }, { tools: false, intro: true })
      await sendOne(page, info, 1)
      await sendOne(page, info, 2)
      const fast = intro(page).root.locator("[data-fast]").first()
      await advance(page, async () => (await fast.count()) > 0)
      await page.clock.runFor(600)
      const filter = on ? /^blur\(/ : "none"
      await expect(fast.locator('[data-part="bubble"]')).toHaveCSS("filter", filter)
      await expect(fast.locator('[data-part="reply"]')).toHaveCSS("filter", filter)
    })
  }
})
