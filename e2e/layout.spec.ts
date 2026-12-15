import { devices, type Page, type TestInfo } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"
import { screenTabs } from "../src/model/metrics"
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

const TAB_LABEL = { color: "Color", decay: "Decay", contrast: "Contrast", counts: "Counts", logs: "Logs" } as const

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
      screen: q('[data-part="panel-card"] [data-part="screen"]'),
      findings: q('[data-part="panel-card"] [data-part="findings"]'),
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
      sheetInert: [...document.querySelectorAll('[data-part="panel-sheet"] :is([data-part="screen"], [data-part="findings"])')].map((el) => !!el.closest("[inert]")),
      // The stage display's outer shadows, without the insets: [x, y, blur, spread] each.
      stageShadows: outer(document.querySelector('[data-region="stage"] [data-kit="display-bezel"]')!),
      // The same for the metric displays, the screen and the mini chart, whichever are drawn.
      metricShadows: [...document.querySelectorAll('[data-part="screen"] [data-kit="display-bezel"], [data-part="mini-chart"] [data-kit="display-bezel"]')].map(outer),
      radius: { player: radius('[data-part="player-card"]'), card: radius('[data-part="panel-card"]'), bezel: radius('[data-region="stage"] [data-kit="display-bezel"]') },
      bezel: q('[data-region="stage"] [data-kit="display-bezel"]')!,
      image: q('[data-region="stage"] [data-kit="display-screen"]')!,
      canvas: q('[data-region="stage"] canvas')!,
      wheel: q('[data-part="pagewheel"]'),
      demoParts: document.querySelectorAll('[data-part="strip"], [data-part="reel"], [data-part="skimmer"], [data-tile]').length,
      controls,
      keys,
    }
  })
}

type Measured = Awaited<ReturnType<typeof measure>>

// An ARIA snapshot template as a tree: a node, or a node with its children.
type Aria = string | [string, Aria[]]
const aria = (nodes: Aria[], depth = 0): string =>
  nodes
    .map((n) => (typeof n === "string" ? `${"  ".repeat(depth)}- ${n}` : `${"  ".repeat(depth)}- ${n[0]}:\n${aria(n[1], depth + 1)}`))
    .join("\n")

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
function checkSplit(m: Measured, fine: boolean) {
  const { app, player, card, stage, timeline, header, screen, findings, toolbar } = m
  for (const [what, b] of Object.entries({ player, card, stage, timeline, header, screen, findings, toolbar })) expect(b, what).not.toBeNull()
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

  below(screen!, header!, "L7: the screen under the header")
  below(findings!, screen!, "L7: the findings under the screen")
  below(toolbar!, findings!, "L7: the toolbar row last")
  near(header!.y - card!.y, 14, "L7: padding above")
  near(header!.x - card!.x, 16, "L7: padding at the sides")
  near(bottom(card!) - bottom(toolbar!), 18, "L7: padding below")

  // PN12, LP1: LOUPE (fine pointers only), BBOX and ABOUT at the end of the toolbar row, 62 × 48.
  expect(keyNames(m, "end")).toEqual([...(fine ? ["Loupe"] : []), "Bbox", "About"])
  for (const k of m.keys) {
    expect(k.width, `${k.name} width`).toBeCloseTo(62, 0)
    expect(k.height, `${k.name} height`).toBeCloseTo(48, 0)
  }
  near(Math.max(...m.keys.map(right)), right(card!) - 16, "the toggle group ends at the card's padding")
  // Leo: the wheel row ends level with LOUPE, BBOX and ABOUT, as far above its card's edge as they are above theirs.
  for (const k of m.keys) near(bottom(timeline!), bottom(k), `the wheel row's bottom lines up with ${k.name}'s`)

  expect(!!m.chart, "L11: the chart shows once the app is chartMinH tall").toBe(app.height >= DEFAULTS["layout.chartMinH"])
}

// L8, L10, L11, DL3: the top bar, the stage at up to 82% of the width over the wheel row, and the peeking sheet.
function checkSheet(m: Measured, fine: boolean) {
  const { app, top, stage, timeline, sheet } = m
  for (const [what, b] of Object.entries({ top, stage, timeline, sheet })) expect(b, what).not.toBeNull()
  expect(m.card, "no panel card").toBeNull()

  near(top!.y, app.y, "L8: the top bar at the top")
  near(top!.height, DEFAULTS["layout.topBarH"], "L10: topBarH")
  expect(keyNames(m, "start"), "L8: BBOX and LOUPE at the left").toEqual(["Bbox", ...(fine ? ["Loupe"] : [])])
  expect(keyNames(m, "end"), "L8: ABOUT at the right").toEqual(["About"])
  if (stage!.width >= app.width * 0.82 - 1) near(Math.min(...m.keys.map((k) => k.x)), stage!.x, "the left key lines up with the stage")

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
  expect(m.sheetInert, "L8: below its header the peeking sheet is inert").toEqual([true, true])
  // Leo: at least 8 px between the wheel row and the sheet.
  expect(sheet!.y - bottom(timeline!), "8 px under the wheel row").toBeGreaterThanOrEqual(8 - 0.5)

  if (m.chart && m.chart.y < bottom(app) - 0.5) expect(m.chartOpacity, "L8, L11: any chart over the edge stays unseen until the sheet rises").toBe(0)
}

test.describe("@layout", () => {
  for (const [label, sizeOf] of Object.entries(SIZES)) {
    test(`arranges the analyzer at the ${label} size`, async ({ page, open }, info) => {
      const device = deviceOf(info)
      const size = sizeOf(device)
      test.skip(!size, `${device} has no ${label} size`)
      await page.setViewportSize(size!)
      const { manifest } = await viewOf(page, VIEW)
      await open()
      await expect(page.locator("[data-layout]")).toBeVisible()
      await expect.poll(() => page.locator('[data-region="stage"] canvas').evaluate((c) => (c as HTMLCanvasElement).width)).toBeGreaterThan(0)

      const m = await measure(page)
      const fine = !info.project.use.hasTouch
      const layout = expectedLayout(m.app)
      expect(m.layout).toBe(layout)
      expect(m.pointer).toBe(fine ? "fine" : "coarse")

      // L12: the page never scrolls.
      for (const [axis, overflow] of Object.entries(m.scroll)) expect(overflow, `the page overflows (${axis})`).toBeLessThanOrEqual(0)

      const { V_AspectW, V_AspectH } = manifest.view
      expect(Math.abs((m.image.width * V_AspectH) / V_AspectW - m.image.height), "image ratio").toBeLessThanOrEqual(1)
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

      if (layout === "split") checkSplit(m, fine)
      else checkSheet(m, fine)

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
    await expect(page.getByRole("dialog", { name: "AI-50 Hermeneutics" }), "no sheet as a dialog over it").toHaveCount(0)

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
    await expect(p.tabs).toBeVisible()
    await expect(p.findings).toBeVisible()

    // L11, Figma 20:94: with panel.phoneChart, the tab's lines in a mini chart: a display of its own 99 px wide, as tall
    // as the screen and 12 px to its right.
    if (!DEFAULTS["panel.phoneChart"]) return void (await expect(p.chart, "no chart in the sheet").toHaveCount(0))
    await expect(p.mini.locator('[data-part="chart"]')).toBeVisible()
    const screen = (await p.screenDisplay.boundingBox())!
    const mini = (await p.mini.boundingBox())!
    // Figma draws three tabs. PN3's four are wider, and where they and the readouts need the room the mini chart
    // narrows, to no less than 56 px.
    if (screenTabs(DEFAULTS["panel.third"]).length === 3) near(mini.width, 99, "the mini chart's width")
    else expect(mini.width, "the mini chart narrows for four tabs").toBeGreaterThanOrEqual(56 - 0.5)
    expect(mini.width, "the mini chart's width").toBeLessThanOrEqual(99 + 0.5)
    const tabSpill = await p.tabs.evaluate((list) => Math.max(...[...list.querySelectorAll('[role="tab"]')].map((tab) => tab.getBoundingClientRect().right - list.getBoundingClientRect().right)))
    expect(tabSpill, "every tab fits the screen").toBeLessThanOrEqual(0.5)
    near(mini.y, screen.y, "the mini chart's top")
    near(mini.height, screen.height, "the mini chart's height")
    near(mini.x - right(screen), 12, "the gap between the screen and the mini chart")
    const spill = await p.sheet.locator('[data-part="readout"] :is(dt, dd)').evaluateAll((els) => els.map((el) => el.scrollWidth - el.clientWidth))
    expect(spill, "every readout fits its column").toEqual(spill.map(() => 0))

    // Figma 20:125: where the screen's readouts, the mini chart and the Close key's column fit side by side, the key
    // hangs beside the row, which ends 12 px before it. The iPhone's sheet is too narrow, so its row runs the full
    // width under the key.
    if (deviceOf(info) === "ipad-pro-11") {
      near(close.x - right(mini), 12, "the row ends 12 px before Close")
      expect(screen.y, "the row starts beside Close").toBeLessThan(bottom(close))
    } else {
      near(right(sheet) - right(mini), 16, "the row spans the sheet's padding")
      below(screen, close, "the row starts under Close")
    }
  })

  test("with panel.phoneChart off, the raised sheet has no chart and its screen runs the full width under Close", async ({ page, settings }, info) => {
    test.skip(deviceOf(info) !== "iphone-16" && deviceOf(info) !== "ipad-pro-11", "the sheet arrangement is the iPhone's and the iPad's in portrait")
    await settings({ "panel.phoneChart": false }, { tools: false })
    const p = panel(page)
    await showPanel(page)
    await expect(p.tabs).toBeVisible()
    await expect(p.chart).toHaveCount(0)
    await expect(p.mini).toHaveCount(0)
    const sheet = (await p.sheet.boundingBox())!
    const close = (await p.close.boundingBox())!
    const screen = (await p.screenDisplay.boundingBox())!
    near(right(sheet) - right(close), 12, "Close 12 px in from the sheet's right edge")
    near(right(sheet) - right(screen), 16, "the screen spans the sheet's padding")
    below(screen, close, "the screen starts under Close")
  })

  test("the analyzer's accessibility tree", async ({ page, open }, info) => {
    const { registry, manifest } = await viewOf(page, VIEW)
    const tag = registry.models.find((m) => m.M_Id === manifest.view.V_Model)!.M_Tag!
    const tabs = screenTabs(DEFAULTS["panel.third"]).map((t) => `tab "${TAB_LABEL[t]}"${t === "color" ? " [selected]" : ""}`)
    const loupe = info.project.use.hasTouch ? [] : ['button "Loupe"']
    const viewer: Aria = [
      'region "Viewer"',
      [`figure ${JSON.stringify(`Round 1 of ${manifest.view.V_Rounds}.${manifest.frames[0]?.F_Alt ? ` ${manifest.frames[0].F_Alt}` : ""}`)}`, ['navigation "Frames"', ['button "Previous page"', 'slider "Frames"', 'button "Next page"']]],
    ]
    // Leo: five tabs take the model's tag's room.
    const screen: Aria[] = [['tablist "Measures"', tabs], ...(tabs.length < 5 ? [`text: ${tag}`] : []), 'tabpanel "Color"', 'list "Findings"']
    await open()
    const editor = page.locator("[data-layout]")
    await expect(editor).toBeVisible()

    if ((await editor.getAttribute("data-layout")) === "split") {
      await expect(editor).toMatchAriaSnapshot(
        aria([
          'heading "HK-Maxxing" [level=1]',
          [
            "main",
            [
              viewer,
              ['region "AI-50 Hermeneutics"', ['heading "AI-50 Hermeneutics" [level=2]', ...screen, ['toolbar "View"', [...loupe, 'button "Bbox"', 'button "About"']]]],
            ],
          ],
        ]),
      )
    } else {
      await expect(editor).toMatchAriaSnapshot(
        aria([
          'heading "HK-Maxxing" [level=1]',
          ["banner", [['toolbar "View"', ['button "Bbox"', ...loupe]], ['toolbar "Tools"', ['button "About"']]]],
          ["main", [viewer]],
          ['region "AI-50 Hermeneutics"', ['heading "AI-50 Hermeneutics" [level=2]', 'button "Show the analysis" [expanded=false]']],
        ]),
      )
      await showPanel(page)
      await expect(editor).toMatchAriaSnapshot(
        aria([
          ["main", [viewer]],
          ['region "AI-50 Hermeneutics"', ['heading "AI-50 Hermeneutics" [level=2]', 'button "Close" [expanded]', ...screen]],
        ]),
      )
    }
    await expect(page.getByRole("slider", { name: "Frames" })).toHaveAttribute("aria-valuemax", String(manifest.view.V_Rounds))
    await expect(page.getByRole("button", { name: /^(Play|Previous frame|Next frame)$/ })).toHaveCount(0)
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
      await expect.poll(() => page.locator('[data-region="stage"] canvas').evaluate((c) => (c as HTMLCanvasElement).width), { timeout: 30_000 }).toBeGreaterThan(0)
      await page.waitForLoadState("networkidle")
      expect(await cls(), "during load").toEqual({ value: 0, sources: [] })

      await page.setViewportSize(devices[landscape].viewport)
      await expect(page.locator('[data-layout="split"]')).toBeVisible()
      await page.waitForTimeout(1000)
      expect(await cls(), "across the rotation").toEqual({ value: 0, sources: [] })
    })
  }
})
