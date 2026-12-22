import type { Page } from "@playwright/test"
import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEW } from "./fixtures"
import { manifestOf } from "./probes/engine"
import { advance, intro, introProjects, motionEngines, press, sampleMotion } from "./probes/intro"

const T0 = new Date("2026-12-14T00:00:00Z")
const FRAME_MS = 16

async function pausedClock(page: Page) {
  await page.clock.install({ time: T0 })
  await page.clock.pauseAt(new Date(T0.getTime() + 1000))
}

async function ready(page: Page, round: number) {
  const ui = intro(page)
  await advance(page, async () => (await ui.root.getAttribute("data-round")) === String(round) && (await ui.root.getAttribute("data-step")) === "ready")
}

test.describe("@intro polish", () => {
  test.beforeEach(introProjects)

  test("the intro shows the new disclaimer without a round counter", async ({ page, openIntro }, info) => {
    await pausedClock(page)
    await openIntro()
    const ui = intro(page)
    await expect(ui.root.getByText("AI can make beautiful mistakes")).toBeVisible()
    await ready(page, 1)
    await press(ui.send, info)
    await ready(page, 2)
    await expect(ui.root.locator('[data-part="round-counter"]')).toHaveCount(0)
  })

  test("the manual replies think before the gray placeholder, then blur into the image", async ({ page, openIntro }, info) => {
    const m = await manifestOf(page, VIEW)
    const ratio = m.view.V_AspectW / m.view.V_AspectH
    await pausedClock(page)
    await openIntro()
    const ui = intro(page)
    for (const r of [1, 2]) {
      await ready(page, r)
      await press(ui.send, info)
      const at: Record<string, number> = {}
      await advance(
        page,
        async () => {
          const s = await page.evaluate((r) => {
            const reply = document.querySelector<HTMLElement>(`[data-part="reply"][data-round="${r}"]`)!
            const line = document.querySelector<HTMLElement>(`[data-part="reply-row"][data-round="${r}"] [data-part="thinking"]`)!
            const skeleton = reply.querySelector('[data-layer="skeleton"]')
            const thumb = reply.querySelector<HTMLElement>('img[data-layer="thumb"]')!
            const box = (el: Element) => el.getBoundingClientRect().toJSON() as DOMRect
            return {
              step: document.querySelector<HTMLElement>('[data-part="intro"]')!.dataset.step,
              stage: reply.dataset.stage,
              line: line.textContent,
              thinking: line.hasAttribute("data-thinking"),
              reply: box(reply),
              skeleton: skeleton ? box(skeleton) : null,
              thumb: Number(getComputedStyle(thumb).opacity),
              now: performance.now(),
            }
          }, r)
          if (s.step === "developing") at.landed ??= s.now
          at[s.stage!] ??= s.now
          if (s.stage === "thinking") {
            expect(s.line).toBe("Thinking")
            expect(s.thinking).toBe(true)
            expect(s.thumb, "no image during thinking").toBe(0)
            expect(s.skeleton, "the skeleton has not entered").toBeNull()
          }
          if (s.stage === "loading") {
            expect(s.line).toBe("Show thinking")
            expect(s.skeleton, "a skeleton").not.toBeNull()
            expect(s.skeleton!.width).toBeCloseTo(s.reply.width, 0)
            expect(s.skeleton!.height).toBeCloseTo(s.reply.height, 0)
            expect(Math.abs(s.reply.width / s.reply.height - ratio), "at the image's ratio").toBeLessThanOrEqual(0.01)
          }
          if (s.stage === "revealing") {
            expect(s.line).toBe("Show thinking")
            expect(s.thinking).toBe(false)
            expect(s.thumb).toBe(1)
            expect(s.skeleton).toBeNull()
          }
          return s.stage === "revealing"
        },
        { stepMs: FRAME_MS },
      )
      expect(at.loading! - at.landed!, `round ${r}: thinks for intro.thinkMs`).toBeGreaterThanOrEqual(DEFAULTS["intro.thinkMs"] - FRAME_MS)
      expect(at.revealing! - at.loading!, `round ${r}: loads for intro.loaderMs`).toBeGreaterThanOrEqual(DEFAULTS["intro.loaderMs"] - 2 * FRAME_MS)
      expect(at.revealing! - at.loading!).toBeLessThanOrEqual(DEFAULTS["intro.loaderMs"] + 2 * FRAME_MS)
      await advance(page, async () => (await ui.reply(r).getAttribute("data-developed")) !== null, { stepMs: FRAME_MS })
    }
  })

  test("IN17 and IN18: the sent prompt starts where it was in the composer, and its reply's row grows in from its top", async ({ page, openIntro }, info) => {
    await pausedClock(page)
    await openIntro()
    const ui = intro(page)
    await ready(page, 1)
    const from = await ui.composer.locator('[data-part="prompt-text"] > span:not(.intro-caret)').evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect)
    const sent = await ui.root.evaluate(() => performance.now())
    await press(ui.send, info)
    const read = () =>
      page.evaluate(() => {
        const bubble = document.querySelector<HTMLElement>('[data-part="turn"][data-round="1"] [data-part="bubble"]')!
        const row = document.querySelector<HTMLElement>('[data-part="reply-row"][data-round="1"]')!
        const b = bubble.getBoundingClientRect()
        const pad = getComputedStyle(bubble)
        const rowStyle = getComputedStyle(row)
        return {
          text: { left: b.left + parseFloat(pad.paddingLeft), top: b.top + parseFloat(pad.paddingTop) },
          fill: Number(getComputedStyle(bubble.querySelector('[data-layer="fill"]')!).opacity),
          row: { transform: rowStyle.transform, scale: [new DOMMatrix(rowStyle.transform).a, new DOMMatrix(rowStyle.transform).d], origin: rowStyle.transformOrigin, opacity: Number(rowStyle.opacity) },
          bubbleMoved: !new DOMMatrix(getComputedStyle(bubble).transform).isIdentity,
          step: document.querySelector<HTMLElement>('[data-part="intro"]')!.dataset.step,
          now: performance.now(),
        }
      })
    const start = await read()
    expect(Math.abs(start.text.left - from.left), "the bubble's text starts at the prompt's left").toBeLessThanOrEqual(1.5)
    expect(Math.abs(start.text.top - from.top), "and at its top").toBeLessThanOrEqual(1.5)
    expect(start.fill, "the bubble's fill fades in around it").toBe(0)
    expect(start.row.opacity).toBe(0)
    expect(start.row.scale[0]).toBeCloseTo(DEFAULTS["intro.rowScale"], 3)
    expect(start.row.scale[1]).toBeCloseTo(DEFAULTS["intro.rowScale"], 3)
    expect(start.row.origin, "from its top left").toBe("0px 0px")

    let landed = 0
    await advance(
      page,
      async () => {
        const s = await read()
        if (s.step === "developing") landed = s.now
        return s.step === "developing"
      },
      { stepMs: FRAME_MS },
    )
    expect(landed - sent, "the send lands after intro.flipMs").toBeGreaterThanOrEqual(DEFAULTS["intro.flipMs"] - FRAME_MS)
    expect(landed - sent).toBeLessThanOrEqual(DEFAULTS["intro.flipMs"] + 3 * FRAME_MS)
    const end = await read()
    expect(end.bubbleMoved).toBe(false)
    expect(end.fill).toBe(1)
    expect(end.row.opacity).toBe(1)
    expect(end.row.transform).toBe("none")
  })

  test("IN19 and IN20: the composer says 問 Nano Banana while it holds no prompt, and shares one radius with the bubbles and images", async ({ page, openIntro }, info) => {
    await pausedClock(page)
    await openIntro()
    const ui = intro(page)
    await ready(page, 1)
    await expect(ui.composer.getByText("問 Nano Banana")).toHaveCount(0)
    await press(ui.send, info)
    await expect(ui.composer.getByText("問 Nano Banana")).toBeVisible()
    await expect(ui.prompt).toHaveAttribute("placeholder", "問 Nano Banana")
    await advance(page, async () => (await ui.reply(1).getAttribute("data-developed")) !== null, { stepMs: FRAME_MS })

    const corners = await page.evaluate(() => {
      const parts = ['[data-part="prompt-input"]', '[data-part="bubble"]', '[data-part="bubble"] > [data-layer="fill"]', '[data-part="reply"]']
      return {
        squircle: CSS.supports("corner-shape", "squircle"),
        parts: parts.map((sel) => {
          const s = getComputedStyle(document.querySelector(sel)!)
          return { sel, radius: s.borderTopLeftRadius, all: [s.borderTopRightRadius, s.borderBottomLeftRadius, s.borderBottomRightRadius], shape: s.getPropertyValue("corner-shape") }
        }),
      }
    })
    for (const p of corners.parts) {
      expect(p.radius, p.sel).toBe(`${DEFAULTS["intro.radius"]}px`)
      expect(p.all, p.sel).toEqual([p.radius, p.radius, p.radius])
      // Chrome serializes the squircle keyword as its superellipse.
      if (corners.squircle) expect(["squircle", "superellipse(2)"], p.sel).toContain(p.shape)
    }
  })
})

test.describe("@intro polish motion", () => {
  test.beforeEach(motionEngines)

  test("the send, the thinking and the loader animate opacity and transform, with the shimmer's background position the one repaint", async ({ page, openIntro }, info) => {
    await openIntro()
    const ui = intro(page)
    await expect(ui.root).toHaveAttribute("data-step", "ready", { timeout: 30_000 })
    await press(ui.send, info)
    // From the send through the thinking and the loader to the develop's first frames.
    const motion = await sampleMotion(page, Math.ceil((DEFAULTS["intro.flipMs"] + DEFAULTS["intro.thinkMs"] + DEFAULTS["intro.loaderMs"]) / FRAME_MS) + 20)
    await expect(ui.reply(1)).toHaveAttribute("data-revealing", "")
    expect(motion.changed.filter, "filter changes").toBe(0)
    expect(motion.changed.boxShadow, "box-shadow changes").toBe(0)
    const animated = new Set(motion.animated)
    const meta = new Set(["offset", "computedOffset", "easing", "composite"])
    const props = [...animated].filter((p) => !meta.has(p))
    // Engines report the shimmer's keyframes as background-position or as its longhands.
    const repaint = ["backgroundPosition", "backgroundPositionX", "backgroundPositionY"]
    expect(props.some((p) => repaint.includes(p)), "the shimmer runs").toBe(true)
    expect(props.filter((p) => !["opacity", "transform", ...repaint].includes(p))).toEqual([])
  })
})
