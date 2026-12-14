import type { Locator, Page } from "@playwright/test"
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

// The digits the counter shows: in each column, the one inside its window.
function shownDigits(counter: Locator) {
  return counter.evaluate((el) =>
    [...el.querySelectorAll("[data-column]")]
      .map((col) => {
        const window = col.parentElement!.getBoundingClientRect()
        const digit = [...col.children].find((d) => Math.abs(d.getBoundingClientRect().top - window.top) < 1)
        return digit?.textContent ?? "?"
      })
      .join(""),
  )
}

test.describe("@intro polish", () => {
  test.beforeEach(introProjects)

  test("IN15: the counter waits for image 01, fades in rising, rolls to it, and never shows a total", async ({ page, openIntro }, info) => {
    await pausedClock(page)
    await openIntro()
    const ui = intro(page)
    const counter = ui.root.locator('[data-part="round-counter"]')
    await ready(page, 1)
    await expect(counter).not.toHaveAttribute("data-shown")
    await expect(counter).toHaveCSS("opacity", "0")
    await press(ui.send, info)

    // Through the send, the thinking and the loader it stays hidden.
    let shownAt = 0
    await advance(
      page,
      async () => {
        const s = await page.evaluate(() => ({
          stage: document.querySelector<HTMLElement>('[data-part="reply"][data-round="1"]')?.dataset.stage,
          opacity: getComputedStyle(document.querySelector('[data-part="round-counter"]')!).opacity,
          now: performance.now(),
        }))
        if (s.stage === "revealing") shownAt = s.now
        else expect(s.opacity, `while image 01 is ${s.stage ?? "not sent"}`).toBe("0")
        return s.stage === "revealing"
      },
      { stepMs: FRAME_MS },
    )
    await expect(counter).toHaveAttribute("data-shown", "")

    // Then it fades in over IN15's fade, rising into place.
    const rises: number[] = []
    let fullAt = 0
    await advance(
      page,
      async () => {
        const s = await counter.evaluate((el) => ({ opacity: Number(getComputedStyle(el).opacity), y: new DOMMatrix(getComputedStyle(el).transform).m42, now: performance.now() }))
        if (s.opacity > 0 && s.opacity < 1) rises.push(s.y)
        if (s.opacity === 1) fullAt = s.now
        return s.opacity === 1
      },
      { stepMs: FRAME_MS },
    )
    expect(fullAt - shownAt).toBeGreaterThanOrEqual(DEFAULTS["intro.tickerInMs"] - 2 * FRAME_MS)
    expect(fullAt - shownAt).toBeLessThanOrEqual(DEFAULTS["intro.tickerInMs"] + 40 + 3 * FRAME_MS)
    expect(Math.max(...rises), "it rises").toBeGreaterThan(0)
    expect(Math.max(...rises)).toBeLessThanOrEqual(DEFAULTS["intro.tickerRisePx"])
    expect(await shownDigits(counter)).toBe("01")
    await expect(counter).not.toContainText("/")
  })

  test("IN16 and IN22: each sent prompt's reply thinks over a skeleton at the image's ratio, loads blurred, then develops", async ({ page, openIntro }, info) => {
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
            expect(s.thumb, "the skeleton shows, not the image").toBe(0)
            expect(s.skeleton, "a skeleton").not.toBeNull()
            expect(s.skeleton!.width).toBeCloseTo(s.reply.width, 0)
            expect(s.skeleton!.height).toBeCloseTo(s.reply.height, 0)
            expect(Math.abs(s.reply.width / s.reply.height - ratio), "at the image's ratio").toBeLessThanOrEqual(0.01)
          }
          if (s.stage === "loading") expect(s.line).toBe("Thinking")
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

  test("IN19 and IN20: the composer says 問 Gemini while it holds no prompt, and shares one radius with the bubbles and images", async ({ page, openIntro }, info) => {
    await pausedClock(page)
    await openIntro()
    const ui = intro(page)
    await ready(page, 1)
    await expect(ui.composer.getByText("問 Gemini")).toHaveCount(0)
    await press(ui.send, info)
    await expect(ui.composer.getByText("問 Gemini")).toBeVisible()
    await expect(ui.prompt).toHaveAttribute("placeholder", "問 Gemini")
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
