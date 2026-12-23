import type { Page, TestInfo } from "@playwright/test"
import { expect, test } from "./fixtures"
import { annotate } from "./probes/annotate"
import { engine } from "./probes/engine"

test.use({ notesEnabled: true })

type Sample = { t: number; o: number; on: boolean; pressed: boolean; turnedFrom?: number; turnedTo?: number }

// Record's entrance on desktops; WebKit draws a frame or so a second on CI, too seldom to land a press mid-fade.
function entranceEngines({ browserName }: { browserName: string }, info: TestInfo) {
  info.skip(!!info.project.use.hasTouch, "Record is for desktops (DV5)")
  info.skip(browserName === "webkit", "WebKit draws the stage in software here, about a frame a second")
}

// The flag on and developer mode off, with Record's chunk loaded and waiting hidden.
async function waiting(page: Page, seed: () => Promise<void>) {
  await seed()
  await engine(page).ready()
  const a = annotate(page)
  await expect(a.devKey).toHaveAttribute("aria-pressed", "false")
  await expect(a.entrance).toBeAttached()
  await expect(a.record).toBeHidden()
}

// Presses the key from the page at chosen points and reads Record's opacity on every frame. The key rides the pane's
// edge, so a pointer press at a fixed spot would miss it. Those presses are untrusted, so a held Shift stands for the
// hand on the key, and the kit's press sounds count as deliberate.
async function pressAndTrace(page: Page, pressWhen: "midway" | "five quick", ms: number) {
  await page.keyboard.down("Shift")
  try {
    return await trace(page, pressWhen, ms)
  } finally {
    await page.keyboard.up("Shift")
  }
}

function trace(page: Page, pressWhen: "midway" | "five quick", ms: number) {
  return page.evaluate(
    async ({ pressWhen, ms }) => {
      const key = document.querySelector<HTMLElement>('button[aria-label="Developer mode"]')!
      const el = document.querySelector('[data-part="entrance"]')!
      const frame = () => new Promise<number>((r) => requestAnimationFrame(r))
      const out: Sample[] = []
      const t0 = await frame()
      key.click()
      let presses = 1
      for (;;) {
        const t = (await frame()) - t0
        const o = parseFloat(getComputedStyle(el).opacity)
        out.push({ t, o, on: el.hasAttribute("data-on"), pressed: key.getAttribute("aria-pressed") === "true" })
        if (pressWhen === "midway" && presses === 1) {
          // Slow engines can skip the whole 240 ms between two frames, so the fade is set to its middle first.
          const fade = el.getAnimations().find((a) => (a as CSSTransition).transitionProperty === "opacity")
          if (!fade) continue
          fade.currentTime = 120
          const from = parseFloat(getComputedStyle(el).opacity)
          key.click()
          for (let i = 0; i < 10 && el.hasAttribute("data-on"); i++) await Promise.resolve()
          out.push({ t, o: parseFloat(getComputedStyle(el).opacity), on: el.hasAttribute("data-on"), pressed: false, turnedFrom: from, turnedTo: parseFloat(getComputedStyle(el).opacity) })
          presses++
        }
        if (pressWhen === "five quick" && presses < 5 && t >= presses * 40) {
          key.click()
          presses++
          continue
        }
        if (t > ms) return out
      }
    },
    { pressWhen, ms },
  ) as Promise<Sample[]>
}

test.describe("@interrupt", () => {
  test.beforeEach(entranceEngines)

  test("developer mode pressed again mid-entrance turns Record around from where it is", async ({ page, settings }) => {
    await waiting(page, () => settings({}, { devmode: true, tools: false }))
    const trace = await pressAndTrace(page, "midway", 900)
    const turn = trace.findIndex((s) => s.turnedFrom !== undefined)
    expect(turn, "the second press landed during the fade").toBeGreaterThan(0)
    const { turnedFrom, turnedTo, on } = trace[turn]!
    expect(on, "the press took effect at once").toBe(false)
    expect(turnedFrom!).toBeGreaterThanOrEqual(0.4)
    expect(turnedFrom!, "Record was still fading in").toBeLessThan(1)
    // A few milliseconds of the exit's easing may pass between the two reads; a restart would be a jump to 1 or 0.
    expect(Math.abs(turnedTo! - turnedFrom!), "the exit starts from where the fade stood").toBeLessThan(0.15)
    // From the turn on, the fade only goes down, to nothing.
    const after = trace.slice(turn).map((s) => s.o)
    for (let i = 1; i < after.length; i++) expect(after[i]!, `frame ${turn + i} keeps going out`).toBeLessThanOrEqual(after[i - 1]! + 1e-6)
    expect(after.at(-1)).toBe(0)
    const a = annotate(page)
    await expect(a.devKey).toHaveAttribute("aria-pressed", "false")
    await expect(a.record).toBeHidden()
    await expect(a.pane).not.toHaveAttribute("data-open")
  })

  test("five quick presses end where the last one leaves developer mode", async ({ page, settings }) => {
    await waiting(page, () => settings({}, { devmode: true, tools: false }))
    await pressAndTrace(page, "five quick", 900)
    const a = annotate(page)
    await expect(a.devKey).toHaveAttribute("aria-pressed", "true")
    await expect(a.record).toBeVisible()
    await expect.poll(() => a.entrance.evaluate((el) => getComputedStyle(el).opacity)).toBe("1")
    await expect(a.pane).toHaveAttribute("data-open", "")
  })

  test("Record pressed mid-entrance opens its field", async ({ page, settings }) => {
    await page.emulateMedia({ reducedMotion: "reduce" })
    await waiting(page, () => settings({ "a11y.reducedFadeMs": 600 }, { devmode: true, tools: false }))
    const a = annotate(page)
    await page.keyboard.down("Shift")
    try {
      const opacity = await a.devKey.evaluate(async (key: HTMLElement) => {
        key.click()
        const entrance = document.querySelector<HTMLElement>('[data-part="entrance"]')!
        for (let i = 0; i < 10 && !entrance.hasAttribute("data-on"); i++) await Promise.resolve()
        getComputedStyle(entrance).opacity
        const fade = entrance.getAnimations().find((a) => (a as CSSTransition).transitionProperty === "opacity")!
        fade.currentTime = 300
        const value = Number(getComputedStyle(entrance).opacity)
        entrance.querySelector("button")!.click()
        return value
      })
      expect(opacity, "the press landed during the fade").toBeGreaterThan(0)
      expect(opacity, "the press landed during the fade").toBeLessThan(1)
    } finally {
      await page.keyboard.up("Shift")
    }
    await expect(a.field).toBeFocused()
    await expect(a.field).toHaveAccessibleName("New finding at R01")
    await a.field.press("Escape")
    await expect(a.field).toHaveCount(0)
  })
})
