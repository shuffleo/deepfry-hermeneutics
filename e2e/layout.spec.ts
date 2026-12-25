import { devices, type Page, type TestInfo } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"
import { parseManifest, parseRegistry } from "../src/model/schema"
import type { Registry, ViewManifest } from "../src/model/types"
import { DEFAULTS } from "../src/settings/file"
import { DEVICES, IPAD_VIEWPORT, type DeviceName } from "./devices"
import { expect, test, VIEW } from "./fixtures"
import { panel, sheetSettled, showPanel, shownHeight } from "./probes/panel"

type Size = { width: number; height: number }
type Layout = "split" | "sheet"

// Every profile at its own size and its landscape size, and the desktops at two more window sizes.
const SIZES: Record<string, (device: DeviceName) => Size | null> = {
  profile: (d) => DEVICES[d].viewport,
  landscape: (d) =>
    d === "iphone-16" ? devices["iPhone 16 landscape"].viewport : d === "ipad-pro-11" ? IPAD_VIEWPORT.landscape : null,
  "1024 × 768": (d) => (d.startsWith("desktop") ? { width: 1024, height: 768 } : null),
  "1920 × 1080": (d) => (d.startsWith("desktop") ? { width: 1920, height: 1080 } : null),
}

function deviceOf(info: TestInfo): DeviceName {
  return info.project.name as DeviceName
}

// L1: split once the app is at least splitMinW wide and at least splitMinAspect times as wide as it is tall.
function expectedLayout(app: Size): Layout {
  return app.width >= DEFAULTS["layout.splitMinW"] && app.width >= DEFAULTS["layout.splitMinAspect"] * app.height ? "split" : "sheet"
}

async function viewOf(page: Page, view: string): Promise<{ registry: Registry; manifest: ViewManifest }> {
  const registry = parseRegistry(await (await page.request.get("/media/registry.json")).json())
  const entry = registry.views.find((v) => v.V_Key === view)!
  return { registry, manifest: parseManifest(await (await page.request.get(`/media/${entry.V_Manifest}`)).json()) }
}

type Box = { x: number; y: number; width: number; height: number }

// One read of everything the checks below compare.
function measure(page: Page) {
  return page.evaluate(() => {
    const box = (el: Element | null): Box | null => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return r.width > 0 || r.height > 0 ? { x: r.x, y: r.y, width: r.width, height: r.height } : null
    }
    const q = (selector: string) => box(document.querySelector(selector))
    const outer = (el: Element) =>
      getComputedStyle(el)
        .boxShadow.split(/,(?![^(]*\))/)
        .filter((s) => !s.includes("inset"))
        .map((s) => s.replace(/rgba?\([^)]*\)/, "").trim().split(/\s+/).map(parseFloat))
    const radius = (selector: string) => {
      const el = document.querySelector(selector)
      return el ? parseFloat(getComputedStyle(el).borderTopLeftRadius) : null
    }
    const root = document.querySelector<HTMLElement>('[data-part="editor"]')!
    const cs = getComputedStyle(root)
    const rootBox = box(root)!
    const app = {
      x: rootBox.x + parseFloat(cs.paddingLeft),
      y: rootBox.y + parseFloat(cs.paddingTop),
      width: rootBox.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight),
      height: rootBox.height - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom),
    }
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect()
      return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== "hidden"
    }
    // A control's active area: its box, or a larger absolutely placed ::before or ::after over it.
    const target = (el: Element) => {
      const r = el.getBoundingClientRect()
      let [width, height] = [r.width, r.height]
      for (const pseudo of ["::before", "::after"]) {
        const p = getComputedStyle(el, pseudo)
        if (p.content === "none" || p.position !== "absolute") continue
        width = Math.max(width, parseFloat(p.width) || 0)
        height = Math.max(height, parseFloat(p.height) || 0)
      }
      return { width, height }
    }
    const name = (el: Element) => el.getAttribute("aria-label") ?? el.textContent?.trim() ?? ""
    const controls = [...root.querySelectorAll('button, [role="tab"]')].filter(visible).map((el) => ({ name: name(el), ...target(el) }))
    const keys = [...root.querySelectorAll('[data-part="key"]')].filter(visible).map((el) => ({
      name: name(el),
      side: el.closest("[data-group]")?.getAttribute("data-group") ?? null,
      ...box(el)!,
    }))
    return {
      layout: root.dataset.layout,
      device: root.dataset.device,
      pointer: root.dataset.pointer,
      scroll: {
        x: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        y: document.documentElement.scrollHeight - document.documentElement.clientHeight,
        rootX: root.scrollWidth - root.clientWidth,
        rootY: root.scrollHeight - root.clientHeight,
      },
      app,
      top: q('[data-region="top"]'),
      player: q('[data-part="player-card"]'),
      stage: q('[data-region="stage"]'),
      timeline: q('[data-region="timeline"]'),
      card: q('[data-part="panel-card"]'),
      header: q('[data-part="panel-card"] [data-part="panel-header"]'),
      screen: q('[data-part="panel-card"] [data-part="regular-analysis"]:not([hidden]) [data-part="screen"]'),
      tags: q('[data-part="panel-card"] [data-tag-figures]'),
      toolbar: q('[data-part="panel-card"] [data-part="toolbar"]'),
      chart: q('[data-part="chart"]'),
      // How much of the chart shows, through every part it sits in.
      chartOpacity: (() => {
        let shown = 1
        for (let el = document.querySelector('[data-part="chart"]'); el; el = el.parentElement) shown *= Number(getComputedStyle(el).opacity)
        return shown
      })(),
      sheet: q('[data-part="panel-sheet"]'),
      sheetHeading: q('[data-part="panel-sheet"] h2'),
      sheets: document.querySelectorAll('[data-part="panel-sheet"], [data-part="sheet-peek"], [data-vaul-drawer]').length,
      sheetRest: document.querySelector('[data-part="panel-sheet"]')?.getAttribute("data-snap") ?? null,
      sheetInert: [...document.querySelectorAll('[data-part="panel-sheet"] [data-part="screen"]')].map((el) => !!el.closest("[inert]")),
      // The stage display's outer shadows, without the insets: [x, y, blur, spread] each.
      stageShadows: outer(document.querySelector('[data-region="stage"] [data-kit="display-bezel"]')!),
      // The same for the metric display.
      metricShadows: [...document.querySelectorAll('[data-part="screen"] [data-kit="display-bezel"]')].map(outer),
      radius: { player: radius('[data-part="player-card"]'), card: radius('[data-part="panel-card"]'), bezel: radius('[data-region="stage"] [data-kit="display-bezel"]') },
      bezel: q('[data-region="stage"] [data-kit="display-bezel"]')!,
      image: q('[data-region="stage"] [data-kit="display-screen"]')!,
      canvas: q('[data-region="stage"] canvas[data-part="stage-canvas"]')!,
      wheel: q('[data-part="pagewheel"]'),
      demoParts: document.querySelectorAll('[data-part="strip"], [data-part="reel"], [data-part="skimmer"], [data-tile]').length,
      controls,
      keys,
    }
  })
}

type Measured = Awaited<ReturnType<typeof measure>>

const right = (b: Box) => b.x + b.width
const bottom = (b: Box) => b.y + b.height
const centerX = (b: Box) => b.x + b.width / 2

function overlap(a: Box, b: Box) {
  const w = Math.min(right(a), right(b)) - Math.max(a.x, b.x)
  const h = Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y)
  return w > 0.5 && h > 0.5
}

const near = (got: number, want: number, what: string, within = 1) => expect(Math.abs(got - want), `${what}: ${got} for ${want}`).toBeLessThanOrEqual(within)
const below = (a: Box, b: Box, what: string) => expect(a.y, what).toBeGreaterThanOrEqual(bottom(b) - 0.5)
const keyNames = (m: Measured, side: string) => m.keys.filter((k) => k.side === side).sort((a, b) => a.x - b.x).map((k) => k.name)

// L3 to L7, L11, PN12: the two cards side by side.
function checkSplit(m: Measured) {
  const { app, player, card, stage, timeline, header, screen, tags, toolbar } = m
  for (const [what, b] of Object.entries({ player, card, stage, timeline, header, tags, toolbar })) expect(b, what).not.toBeNull()
  expect(m.top, "no top bar").toBeNull()
  expect(m.sheet, "no sheet").toBeNull()

  near(player!.height, card!.height, "L3: the cards are equally tall")
  expect(m.radius.player, "L3").toBe(32)
  expect(m.radius.card, "L3").toBe(32)
  near((player!.x + right(card!)) / 2, centerX(app), "L3: the pair is centred")

  near(player!.y - app.y, DEFAULTS["layout.padTop"], "L4: padTop")
  near(bottom(app) - bottom(player!), DEFAULTS["layout.pad"], "L4: pad below")
  expect(player!.x - app.x, "L4: pad at the sides").toBeGreaterThanOrEqual(DEFAULTS["layout.pad"] - 0.5)
  near(card!.x - right(player!), DEFAULTS["layout.cardGap"], "L4: cardGap")

  expect(m.radius.bezel, "L5").toBe(28)
  near(m.image.x - m.bezel.x, 11, "L5: the 11 px bezel")
  near(stage!.y - player!.y, 16, "L5: padding above the stage")
  near(centerX(stage!), centerX(player!), "L5: the stage is centred in its card")
  near(timeline!.y - bottom(stage!), 15, "L5: the gap over the wheel row")
  // Leo: the stage is set into the card's surface, with the kit's rim and lip but no shadow cast below it.
  expect(m.stageShadows.filter(([, , blur]) => blur! > 0), "the stage display casts no shadow").toEqual([])

  near(card!.width, DEFAULTS["layout.panelW"], "L6")

  if (m.device === "desktop") {
    expect(screen).not.toBeNull()
    below(screen!, header!, "L7: the metrics screen under the header")
    below(tags!, screen!, "L7: the current-frame tags under the metrics screen")
  } else {
    expect(screen, "compact Data is a separate page").toBeNull()
    below(tags!, header!, "L7: the default Tags page is under the header")
  }
  below(toolbar!, tags!, "L7: the toolbar row last")
  near(header!.y - card!.y, m.device === "phone" ? 14 : 24, "the maker's plate sits inside the view controls")
  near(header!.x - card!.x, 16, "L7: padding at the sides")
  near(bottom(card!) - bottom(toolbar!), 18, "L7: padding below")

  // PN12, LP1, ZM10: LOUPE, BBOX and ABOUT at the end of the toolbar row, 62 × 48.
  expect(keyNames(m, "end")).toEqual(m.pointer === "fine" ? ["Loupe", "Bbox", "About"] : ["Bbox", "About"])
  for (const k of m.keys) {
    expect(k.width, `${k.name} width`).toBeCloseTo(62, 0)
    expect(k.height, `${k.name} height`).toBeCloseTo(48, 0)
  }
  near(Math.max(...m.keys.filter((k) => k.side === "end").map(right)), right(card!) - 16, "the toggle group ends at the card's padding")
  // Leo: the wheel row ends level with LOUPE, BBOX and ABOUT, as far above its card's edge as they are above theirs.
  for (const k of m.keys) near(bottom(timeline!), bottom(k), `the wheel row's bottom lines up with ${k.name}'s`)

  expect(!!m.chart, "L11: the desktop Data chart shows once the app is chartMinH tall").toBe(m.device === "desktop" && app.height >= DEFAULTS["layout.chartMinH"])
}

// L8, L10, L11, DL3: the top bar, the stage at up to 82% of the width over the wheel row, and the peeking sheet.
function checkSheet(m: Measured) {
  const { app, top, stage, timeline, sheet } = m
  for (const [what, b] of Object.entries({ top, stage, timeline, sheet })) expect(b, what).not.toBeNull()
  expect(m.card, "no panel card").toBeNull()

  near(top!.y, app.y, "L8: the top bar at the top")
  near(top!.height, DEFAULTS["layout.topBarH"], "L10: topBarH")
  const viewKeys = m.keys.filter((key) => key.side === "end")
  expect(viewKeys.map((key) => key.name)).toEqual(["Bbox", "About"])
  for (const key of viewKeys) below(key, timeline!, "the view keys sit below the wheel")

  expect(stage!.width, "L8: the stage at most 82% of the width").toBeLessThanOrEqual(app.width * 0.82 + 1)
  near(centerX(stage!), centerX(app), "L8: the stage is centred")
  below(stage!, top!, "L8: the stage under the top bar")
  below(timeline!, stage!, "L8: the wheel row under the stage")
  near(timeline!.height, DEFAULTS["layout.wheelRowH"], "L10: wheelRowH")

  // Leo: one sheet, which peeks and rises; nothing else slides in for the raised state.
  expect(m.sheets, "one sheet").toBe(1)
  expect(m.sheetRest).toBe("peek")
  near(bottom(app) - sheet!.y, DEFAULTS["delight.vaulPeek"], "DL3: vaulPeek of the sheet shows at the bottom edge")
  near(sheet!.height, (app.height * DEFAULTS["delight.vaulUp"]) / 100, "DL3: the sheet is vaulUp tall, the rest of it below the edge")
  near(sheet!.x - app.x, 4, "the sheet spans the width less 4 px a side")
  expect(m.sheetHeading, "the peek shows the panel's header").not.toBeNull()
  expect(m.sheetInert, "L8: below its header the peeking sheet is inert").toEqual([true])
  // Leo: at least 8 px between the wheel row and the sheet.
  expect(sheet!.y - bottom(timeline!), "8 px under the wheel row").toBeGreaterThanOrEqual(8 - 0.5)

  if (m.chart && m.chart.y < bottom(app) - 0.5) expect(m.chartOpacity, "L8, L11: any chart over the edge stays unseen until the sheet rises").toBe(0)
}

test("@layout the two public mobile controls sit together in the center", async ({ page, open }) => {
  await page.setViewportSize(devices["iPhone 16"].viewport)
  await open()
  const row = page.locator('[data-part="mobile-tools"]')
  const play = row.getByRole("button", { name: "Play", exact: true })
  const about = row.getByRole("button", { name: "About", exact: true })
  await expect(row.getByRole("button")).toHaveCount(2)
  await expect(play).toBeVisible()
  await expect(about).toBeVisible()

  const [bar, start, end] = await Promise.all([row.boundingBox(), play.boundingBox(), about.boundingBox()])
  near((start!.x + right(end!)) / 2, centerX(bar!), "the pair is centered")
  near(end!.x - right(start!), 12, "the buttons are grouped")
})

test.describe("@layout", () => {
  test.use({ bboxEnabled: true })
  test("the first uncached channel switch holds the original display until a real incoming picture is ready", async ({ page, open, browserName }) => {
    if (browserName === "webkit") test.slow()
    const switchTimeout = browserName === "webkit" ? 15_000 : undefined
    // Artificially hold the incoming manifest: the cold path MUST NOT jump
    // to full static or hide/remount the hardware while the network waits.
    let release!: () => void
    const blocked = new Promise<void>(resolve => { release = resolve })
    await page.route("**/media/hk.gpt-image/manifest.*.json", async route => {
      await blocked
      await route.continue()
    })
    await open()
    const editor = page.locator('[data-part="editor"]')
    const stage = page.locator('[data-region="stage"] [data-kit="display-screen"]')
    await expect(stage).toBeVisible()
    const original = await editor.elementHandle()
    try {
      await page.getByRole("radio", { name: "GPT Image", exact: true }).click()
      await expect(page.getByRole("radio", { name: "GPT Image", exact: true })).toHaveAttribute("aria-checked", "true")
      await page.waitForTimeout(750)
      await expect(editor).toHaveAttribute("data-view", "hk.nano-banana-pro")
      await expect(editor).toHaveCSS("opacity", "1")
      await expect(stage).toHaveAttribute("data-vcr-mode", "idle")
      await expect(stage).toHaveAttribute("data-source-blend", "false")
      await stage.evaluate(el => {
        const samples: number[] = []
        const snow = el.querySelector('[data-part="vcr-snow"]')!
        let frame = 0
        const sample = () => {
          if (el.getAttribute("data-vcr-mode") === "switch") samples.push(Number(getComputedStyle(snow).opacity))
          frame = requestAnimationFrame(sample)
        }
        el.addEventListener("report-snow", () => {
          cancelAnimationFrame(frame)
          el.setAttribute("data-snow-samples", JSON.stringify(samples))
        }, { once: true })
        frame = requestAnimationFrame(sample)
      })
    } finally {
      release()
    }
    await expect(editor).toHaveAttribute("data-view", "hk.gpt-image", { timeout: switchTimeout })
    await expect(stage).toHaveAttribute("data-vcr-mode", "idle", { timeout: switchTimeout })
    await expect(stage).toHaveAttribute("data-source-blend", "false", { timeout: switchTimeout })
    const snow = await stage.evaluate(el => {
      el.dispatchEvent(new Event("report-snow"))
      return JSON.parse(el.getAttribute("data-snow-samples")!) as number[]
    })
    expect(snow.length).toBeGreaterThan(0)
    expect(Math.max(...snow)).toBeLessThanOrEqual(0.25)
    expect(await original!.evaluate(el => el === document.querySelector('[data-part="editor"]'))).toBe(true)
    await expect(editor).toHaveCSS("opacity", "1")
  })

  test("the transport and view buttons share the kit corner profile, but arrows remain round", async ({ page, open }) => {
    await open()
    await expect(page.locator('[data-part="transport-key"]')).toBeVisible()
    const shapes = await page.evaluate(() => {
      const keys = [...document.querySelectorAll<HTMLElement>('[data-part="transport-key"], [data-part="key"]')].filter(el => el.getBoundingClientRect().width > 0)
      const styles = (el: Element) => {
        const cs = getComputedStyle(el)
        return { radius: parseFloat(cs.borderTopLeftRadius), shape: cs.getPropertyValue("corner-shape"), width: el.getBoundingClientRect().width, height: el.getBoundingClientRect().height }
      }
      return {
        supports: CSS.supports("corner-shape", "squircle"),
        keys: keys.map(styles), arrow: styles(document.querySelector('[aria-label="Next page"]')!)
      }
    })
    expect(shapes.keys.length).toBeGreaterThanOrEqual(3)
    for (const key of shapes.keys) {
      expect(key.radius).toBe(shapes.supports ? 24 : 12)
      if (shapes.supports) expect(["squircle", "superellipse(2)"]).toContain(key.shape)
    }
    if (shapes.supports) expect(["round", "superellipse(1)"]).toContain(shapes.arrow.shape)
    expect(shapes.arrow.width).toBeCloseTo(shapes.arrow.height, 0)
  })
  test("channel switching preserves display dimensions, and transport sits apart from view toggles", async ({ page, open, browserName }) => {
    if (browserName === "webkit") test.slow()
    const switchTimeout = browserName === "webkit" ? 15_000 : undefined
    await open()
    const stage = page.locator('[data-region="stage"] [data-kit="display-screen"]')
    const play = page.locator('[data-part="transport-key"]')
    await expect(stage).toBeVisible()
    await expect(play).toBeVisible()
    const original = (await stage.boundingBox())!
    near(original.width * 4 / 3, original.height, "stage is 3:4")
    const split = await page.locator('[data-part="editor"]').getAttribute("data-layout") === "split"
    const playRect = (await play.boundingBox())!
    const bboxRect = (await page.getByRole("button", { name: /^Bbox$/i }).boundingBox())!
    expect(right(playRect)).toBeLessThan(bboxRect.x)
    if (split) {
      near(playRect.x, (await panel(page).screenDisplay.boundingBox())!.x, "transport aligned with the metrics display")
    } else {
      await expect(page.getByRole("button", { name: "Loupe", exact: true })).toHaveCount(0)
    }
    for (const [name, key] of [["GPT Image", "hk.gpt-image"], ["Krea", "hk.krea"], ["Nano Banana", "hk.nano-banana-pro"]] as const) {
      await page.getByRole("radio", { name, exact: true }).click()
      await expect(page.locator('[data-part="editor"]')).toHaveAttribute("data-view", key, { timeout: switchTimeout })
      const actual = (await stage.boundingBox())!
      for (const k of ["x", "y", "width", "height"] as const) near(actual[k], original[k], `${name} ${k}`)
    }
  })

  for (const [label, sizeOf] of Object.entries(SIZES)) {
    test(`arranges the analyzer at the ${label} size`, async ({ page, open }, info) => {
      const device = deviceOf(info)
      const size = sizeOf(device)
      test.skip(!size, `${device} has no ${label} size`)
      await page.setViewportSize(size!)
      await open()
      await expect(page.locator("[data-layout]")).toBeVisible()
      await expect.poll(() => page.locator('[data-region="stage"] canvas[data-part="stage-canvas"]').evaluate((c) => (c as HTMLCanvasElement).width)).toBeGreaterThan(0)

      const m = await measure(page)
      const fine = !info.project.use.hasTouch
      const layout = expectedLayout(m.app)
      expect(m.layout).toBe(layout)
      expect(m.pointer).toBe(fine ? "fine" : "coarse")

      // L12: the page never scrolls.
      for (const [axis, overflow] of Object.entries(m.scroll)) expect(overflow, `the page overflows (${axis})`).toBeLessThanOrEqual(0)

      expect(Math.abs((m.image.width * 4) / 3 - m.image.height), "fixed 3:4 image ratio").toBeLessThanOrEqual(1)
      for (const k of ["x", "y", "width", "height"] as const) expect(Math.abs(m.canvas[k] - m.image[k]), `canvas ${k}`).toBeLessThanOrEqual(1)
      expect(m.image.x).toBeGreaterThanOrEqual(m.bezel.x)
      expect(m.image.y).toBeGreaterThanOrEqual(m.bezel.y)
      expect(right(m.image)).toBeLessThanOrEqual(right(m.bezel))
      expect(bottom(m.image)).toBeLessThanOrEqual(bottom(m.bezel))

      // LK5: every control's active area is at least minTarget each way.
      const min = DEFAULTS["look.minTarget"]
      expect(m.controls.length).toBeGreaterThan(3)
      for (const c of m.controls) {
        expect(c.width, `${c.name} width`).toBeGreaterThanOrEqual(min)
        expect(c.height, `${c.name} height`).toBeGreaterThanOrEqual(min)
      }
      expect(m.wheel!.height).toBeGreaterThanOrEqual(min)

      const regions = Object.entries({ top: m.top, player: m.player, card: m.card, sheet: m.sheet }).flatMap(([k, b]) => (b ? [[k, b] as const] : []))
      for (const [i, [a, ra]] of regions.entries()) {
        for (const [b, rb] of regions.slice(i + 1)) expect(overlap(ra, rb), `${a} overlaps ${b}`).toBe(false)
      }

      if (layout === "split") checkSplit(m)
      else checkSheet(m)

      // Leo: the metric displays are set into the panel too, with no shadow cast below them.
      expect(m.metricShadows.length, "the screen's display").toBeGreaterThanOrEqual(1)
      for (const shadows of m.metricShadows) expect(shadows.filter(([, , blur]) => blur! > 0), "a metric display casts no shadow").toEqual([])

      // TL1: the page wheel is the timeline everywhere, and no strip, reel or tile is left in the analyzer.
      expect(m.wheel, "the page wheel").not.toBeNull()
      expect(m.demoParts, "strip, reel, skimmer or tiles").toBe(0)
      await info.attach(`${device} ${size!.width}x${size!.height}`, { body: await page.screenshot(), contentType: "image/png" })
    })
  }

  // L9, DL3: raised, the sheet takes vaulUp of the height, the top bar goes, and the stage shrinks above it with the
  // wheel row still in reach.
  test("raises the sheet over a smaller stage", async ({ page, open }, info) => {
    test.skip(deviceOf(info) !== "iphone-16" && deviceOf(info) !== "ipad-pro-11", "the sheet arrangement is the iPhone's and the iPad's in portrait")
    await open()
    const p = panel(page)
    const before = (await page.locator('[data-region="stage"]').boundingBox())!
    // Leo: the sheet that peeks is the one that rises.
    await p.sheet.evaluate((el) => ((el as HTMLElement & { peeked?: true }).peeked = true))
    await p.raise.click()
    await expect(p.sheet).toHaveAttribute("data-snap", "up")
    await expect(page.locator('[data-region="top"]'), "L9: the top bar hides").toBeHidden()
    await expect(p.close, "the key that raised it reads Close, and keeps focus").toBeFocused()
    await sheetSettled(page)
    expect(await p.sheet.evaluate((el) => (el as HTMLElement & { peeked?: true }).peeked), "the same sheet").toBe(true)
    expect(await page.locator('[data-part="panel-sheet"], [data-part="sheet-peek"], [data-vaul-drawer]').count(), "and no other").toBe(1)
    await expect(page.getByRole("dialog", { name: "DEEPFRY HERMENEUTICS" }), "no sheet as a dialog over it").toHaveCount(0)

    const H = page.viewportSize()!.height
    expect(await shownHeight(p.sheet), "vaulUp of the height").toBeCloseTo((H * DEFAULTS["delight.vaulUp"]) / 100, -1)
    const sheetTop = (await p.sheet.boundingBox())!.y
    const stage = (await page.locator('[data-region="stage"]').boundingBox())!
    const wheel = (await page.locator('[data-region="timeline"]').boundingBox())!
    expect(stage.height, "the stage shrinks").toBeLessThan(before.height)
    expect(sheetTop - bottom(wheel), "the wheel row stays 8 px above the sheet").toBeGreaterThanOrEqual(8 - 0.5)
    near(centerX(stage), page.viewportSize()!.width / 2, "the stage stays centred")

    // L9, Figma 3:6668: the kit's round 40 px Close key, 12 px from the sheet's top and right edges.
    const sheet = (await p.sheet.boundingBox())!
    const close = (await p.close.boundingBox())!
    expect([close.width, close.height], "the round 40 px Close key").toEqual([40, 40])
    expect(await p.close.evaluate((el) => [el.getAttribute("data-shape"), getComputedStyle(el).borderTopLeftRadius]), "the kit's round key").toEqual(["round", "50%"])
    near(close.y - sheet.y, 12, "Close 12 px under the sheet's top edge")
    near(right(sheet) - right(close), 12, "Close 12 px in from the sheet's right edge")
    await expect(p.sheet.getByRole("radio", { name: "Tags" })).toHaveAttribute("aria-checked", "true")
    await showPanel(page, "Data")
    await expect(p.tabs).toBeVisible()
    const screen = (await p.screenDisplay.boundingBox())!
    near(right(sheet) - right(screen), 16, "the display spans the sheet's padding")
    below(screen, close, "the display starts under Close")
    if (DEFAULTS["panel.phoneChart"]) await expect(p.screenDisplay.locator('[data-part="chart"]:visible')).toHaveCount(1)
    else await expect(p.chart).toHaveCount(0)
    await showPanel(page, "Tags")
    await expect(p.sheet.getByRole("region", { name: "Tag analysis" })).toBeVisible()
    await expect(p.screenDisplay).toBeHidden()

  })

  test("with panel.phoneChart off, the raised sheet has no chart and its screen runs the full width under Close", async ({ page, settings }, info) => {
    test.skip(deviceOf(info) !== "iphone-16" && deviceOf(info) !== "ipad-pro-11", "the sheet arrangement is the iPhone's and the iPad's in portrait")
    await settings({ "panel.phoneChart": false }, { tools: false })
    const p = panel(page)
    await showPanel(page)
    await expect(p.tabs).toBeVisible()
    await expect(p.chart).toHaveCount(0)
    const sheet = (await p.sheet.boundingBox())!
    const close = (await p.close.boundingBox())!
    const screen = (await p.screenDisplay.boundingBox())!
    near(right(sheet) - right(close), 12, "Close 12 px in from the sheet's right edge")
    near(right(sheet) - right(screen), 16, "the screen spans the sheet's padding")
    below(screen, close, "the screen starts under Close")
  })

  test("the analyzer's accessibility tree", async ({ page, open }) => {
    const { manifest } = await viewOf(page, VIEW)
    await open()
    const editor = page.locator("[data-layout]")
    await expect(editor).toBeVisible()
    await expect(editor.getByRole("heading", { level: 1, name: "Deepfry Hermeneutics", exact: true })).toBeAttached()
    const city = editor.getByRole("combobox", { name: "City" })
    await expect(city).toHaveValue("Hong Kong")
    await editor.getByRole("button", { name: "Show city" }).click()
    const listbox = page.getByRole("listbox")
    await expect(listbox).toBeVisible()
    await expect(page.getByRole("option", { name: "More coming soon...", exact: true })).toBeDisabled()
    await expect(page.locator('[data-part="combobox-popup"][data-screen]')).toHaveCSS("background-image", /radial-gradient/)
    await city.fill("zz")
    await expect(page.getByText("No matches.", { exact: true })).toBeVisible()
    await city.press("Escape")
    await expect(listbox).toBeHidden()
    await expect(city).toHaveValue("Hong Kong")
    await expect(editor.getByRole("radiogroup", { name: "Image model" })).toBeVisible()
    await expect(editor.getByRole("navigation", { name: "Frames" })).toBeVisible()
    await expect(editor.getByRole("region", { name: "DEEPFRY HERMENEUTICS" })).toBeAttached()
    const split = (await editor.getAttribute("data-layout")) === "split"
    if (!split || (await editor.getAttribute("data-device")) !== "desktop") await showPanel(page)
    await expect(panel(page).tab("Color")).toHaveAttribute("aria-selected", "true")
    await expect(editor.locator('[data-part="screen-tag"]')).toHaveCount(0)
    if (!split || (await editor.getAttribute("data-device")) !== "desktop") {
      await expect(editor.getByRole("radiogroup", { name: "Analysis section" })).toBeVisible()
      await expect(editor.getByRole("radio", { name: "Notes", exact: true })).toHaveCount(0)
    }
    await expect(panel(page).findings).toHaveCount(0)
    await expect(page.getByRole("slider", { name: "Frames" })).toHaveAttribute("aria-valuemax", String(manifest.view.V_Rounds))
    await expect(page.getByRole("button", { name: /^(Previous frame|Next frame)$/ })).toHaveCount(0)
  })

  test("axe finds nothing, with the sheet down and up", async ({ page, open }) => {
    await open()
    await expect(page.locator("[data-layout]")).toBeVisible()
    const check = async (when: string) => {
      const { violations } = await new AxeBuilder({ page }).include('[data-part="editor"]').analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`), when).toEqual([])
    }
    await check("as it opens")
    if ((await panel(page).sheet.count()) > 0) {
      await showPanel(page)
      await check("with the sheet up")
    }
  })
})

test.describe("@perf", () => {
  // Chromium reports layout shifts, so the touch-throttled profile turns the iPhone and the iPad at their own sizes:
  // the iPhone from the sheet to its landscape split, the iPad from the sheet in portrait to the split in landscape.
  for (const [portrait, landscape] of [
    ["iPhone 16", "iPhone 16 landscape"],
    ["iPad Pro 11", "iPad Pro 11 landscape"],
  ] as const) {
    test(`nothing shifts during load or across a rotation of the ${portrait}`, async ({ page, open, browserName }, info) => {
      test.skip(browserName !== "chromium" || info.project.name !== "touch-throttled", "layout-shift entries are Chromium's")
      // At 10 Mbps the iPad's larger image tier takes most of a minute to load.
      test.setTimeout(120_000)
      const cdp = await page.context().newCDPSession(page)
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 })
      await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 100, downloadThroughput: (10e6 / 8) | 0, uploadThroughput: (10e6 / 8) | 0 })
      await page.addInitScript(() => {
        const w = window as unknown as { __cls: { value: number; sources: string[] } }
        w.__cls = { value: 0, sources: [] }
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean; sources?: { node?: Node }[] })[]) {
            if (e.hadRecentInput) continue
            w.__cls.value += e.value
            for (const s of e.sources ?? []) w.__cls.sources.push((s.node as Element | undefined)?.outerHTML?.slice(0, 120) ?? "?")
          }
        }).observe({ type: "layout-shift", buffered: true })
      })
      const cls = () => page.evaluate(() => (window as unknown as { __cls: { value: number; sources: string[] } }).__cls)

      await page.setViewportSize(devices[portrait].viewport)
      await open()
      await expect(page.locator('[data-layout="sheet"]')).toBeVisible()
      await expect.poll(() => page.locator('[data-region="stage"] canvas[data-part="stage-canvas"]').evaluate((c) => (c as HTMLCanvasElement).width), { timeout: 30_000 }).toBeGreaterThan(0)
      await page.waitForLoadState("networkidle")
      expect(await cls(), "during load").toEqual({ value: 0, sources: [] })

      await page.setViewportSize(devices[landscape].viewport)
      await expect(page.locator('[data-layout="split"]')).toBeVisible()
      await page.waitForTimeout(1000)
      expect(await cls(), "across the rotation").toEqual({ value: 0, sources: [] })
    })
  }
})
