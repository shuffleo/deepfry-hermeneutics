import { devices, type Page, type TestInfo } from "@playwright/test"
import AxeBuilder from "@axe-core/playwright"
import { parseManifest, parseRegistry } from "../src/model/schema"
import type { ViewManifest } from "../src/model/types"
import { DEFAULTS } from "../src/settings/file"
import { DEVICES, IPAD_VIEWPORT, type DeviceName } from "./devices"
import { expect, test, VIEWS } from "./fixtures"

type Size = { width: number; height: number }
type Layout = "phone" | "tablet" | "desktop" | "short"

// Every profile at its own size and its landscape size, and the desktops at two more window sizes.
const SIZES: Record<string, (device: DeviceName) => Size | null> = {
  profile: (d) => DEVICES[d].viewport,
  landscape: (d) =>
    d === "iphone-16" ? devices["iPhone 16 landscape"].viewport : d === "ipad-pro-11" ? IPAD_VIEWPORT.landscape : null,
  "1024 × 768": (d) => (d.startsWith("desktop") ? { width: 1024, height: 768 } : null),
  "1920 × 1080": (d) => (d.startsWith("desktop") ? { width: 1920, height: 1080 } : null),
}

function deviceOf(info: TestInfo): DeviceName {
  return info.project.name.split(":")[0] as DeviceName
}

// L1, from the registry's breakpoints and the profile's pointer.
function expectedLayout(app: Size, coarse: boolean): Layout {
  if (app.width < DEFAULTS["layout.phoneMaxW"]) return "phone"
  if (app.height < DEFAULTS["layout.shortMaxH"]) return "short"
  return coarse ? "tablet" : "desktop"
}

// TL4: tile heights by layout.
const REEL_TILE_H: Record<Exclude<Layout, "desktop">, number> = {
  phone: DEFAULTS["reel.tileH.phone"],
  tablet: DEFAULTS["reel.tileH.tablet"],
  short: DEFAULTS["reel.tileH.short"],
}

async function manifestOf(page: Page, view: string): Promise<ViewManifest> {
  const registry = parseRegistry(await (await page.request.get("/media/registry.json")).json())
  const entry = registry.views.find((v) => v.V_Key === view)!
  return parseManifest(await (await page.request.get(`/media/${entry.V_Manifest}`)).json())
}

type Box = { x: number; y: number; width: number; height: number }

// One read of everything the checks below compare.
function measure(page: Page) {
  return page.evaluate(() => {
    const box = (el: Element | null): Box | null => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return { x: r.x, y: r.y, width: r.width, height: r.height }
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
    const regions = Object.fromEntries(
      ["top", "stage", "transport", "timeline", "inspector"].map((name) => [name, box(document.querySelector(`[data-region="${name}"]`))]),
    ) as Record<"top" | "stage" | "transport" | "timeline" | "inspector", Box>
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect()
      return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== "hidden"
    }
    const controls = [...document.querySelectorAll('[data-part="editor"] :is(button, [role="tab"])')].filter(visible).map((el) => ({
      name: el.getAttribute("aria-label") ?? el.textContent?.trim() ?? "",
      ...box(el)!,
    }))
    const tiles = [...document.querySelectorAll<HTMLImageElement>("[data-tile]")].map((img) => ({
      round: Number(img.dataset.round),
      src: new URL(img.currentSrc || img.src).pathname,
      loaded: img.complete && img.naturalWidth > 0,
      ...box(img)!,
    }))
    const about = document.querySelector('[aria-label="About"]')
    return {
      layout: root.dataset.layout,
      pointer: root.dataset.pointer,
      timeline: root.dataset.timeline,
      scroll: { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, root: root.scrollWidth - root.clientWidth },
      app,
      regions,
      display: box(document.querySelector('[data-kit="display"]'))!,
      bezel: box(document.querySelector('[data-kit="display-bezel"]'))!,
      screen: box(document.querySelector('[data-kit="display-screen"]'))!,
      canvas: box(document.querySelector('[data-region="stage"] canvas'))!,
      aboutIn: about?.closest("[data-region]")?.getAttribute("data-region") ?? null,
      tabsList: box(document.querySelector('[data-region="inspector"] [role="tablist"]'))!,
      tabPanel: box(document.querySelector('[data-region="inspector"] [role="tabpanel"]'))!,
      strip: box(document.querySelector('[data-part="strip"]')),
      reel: box(document.querySelector('[data-part="reel"]')),
      controls,
      tiles,
    }
  })
}

type Measured = Awaited<ReturnType<typeof measure>>

const right = (b: Box) => b.x + b.width
const bottom = (b: Box) => b.y + b.height

function overlap(a: Box, b: Box) {
  const w = Math.min(right(a), right(b)) - Math.max(a.x, b.x)
  const h = Math.min(bottom(a), bottom(b)) - Math.max(a.y, b.y)
  return w > 0.5 && h > 0.5
}

// L2, L4, L5, L6, PN1 and TL1: the arrangement the layout table gives each class.
function checkArrangement(m: Measured, layout: Layout) {
  const { top, stage, transport, timeline, inspector } = m.regions
  const below = (a: Box, b: Box) => expect(a.y, "below").toBeGreaterThanOrEqual(bottom(b) - 0.5)

  if (layout === "phone") {
    for (const r of [top, stage, transport, timeline, inspector]) expect(r.x + r.width / 2).toBeCloseTo(m.app.x + m.app.width / 2, -1)
    below(stage, top)
    below(transport, stage)
    below(timeline, transport)
    below(inspector, timeline)
    expect(bottom(m.tabsList), "tabs sit at the bottom edge").toBeCloseTo(bottom(m.app), 0)
    expect(m.tabsList.y).toBeGreaterThanOrEqual(bottom(m.tabPanel) - 0.5)
    expect(m.display.height, "L3 caps the stage").toBeLessThanOrEqual((m.app.height * DEFAULTS["layout.phone.stageMaxH"]) / 100 + 0.5)
    expect(m.aboutIn).toBe("top")
  } else {
    expect(inspector.x, "inspector beside the stage").toBeGreaterThanOrEqual(right(stage) - 0.5)
    below(transport, stage)
    expect(transport.x).toBeLessThan(right(stage))
    expect(right(transport)).toBeGreaterThan(stage.x)
    below(timeline, transport)
    below(timeline, inspector)
    expect(timeline.width, "timeline across the full width").toBeGreaterThan(m.app.width * 0.9)
    const share = (m.app.width * DEFAULTS["layout.panel.vw"]) / 100
    const panel = Math.min(Math.max(share, DEFAULTS["layout.panel.minW"]), DEFAULTS["layout.panel.maxW"])
    expect(inspector.width, "L5").toBeCloseTo(panel, 0)
    expect(m.tabPanel.y, "tabs head the panel").toBeGreaterThanOrEqual(bottom(m.tabsList) - 0.5)
    if (layout === "short") {
      expect(m.regions.top.height, "no top bar").toBeLessThanOrEqual(1)
      expect(m.aboutIn).toBe("transport")
    } else {
      below(stage, top)
      expect(m.aboutIn).toBe("top")
    }
  }

  if (layout === "desktop") {
    expect(m.timeline).toBe("strip")
    expect(m.strip!.height).toBeCloseTo(DEFAULTS["strip.h"], 0)
  } else {
    expect(m.timeline).toBe("reel")
    for (const t of m.tiles) expect(t.height).toBeCloseTo(REEL_TILE_H[layout], 0)
  }
}

test.describe("@layout", () => {
  for (const [label, sizeOf] of Object.entries(SIZES)) {
    test(`arranges the editor at the ${label} size`, async ({ page, open, media }, info) => {
      const device = deviceOf(info)
      const size = sizeOf(device)
      test.skip(!size, `${device} has no ${label} size`)
      await page.setViewportSize(size!)
      const manifest = await manifestOf(page, VIEWS[media])
      await open()
      await expect(page.locator("[data-layout]")).toBeVisible()
      await expect.poll(() => page.locator('[data-region="stage"] canvas').evaluate((c) => (c as HTMLCanvasElement).width)).toBeGreaterThan(0)
      await expect.poll(() => page.locator("[data-tile]").evaluateAll((imgs) => imgs.every((i) => (i as HTMLImageElement).complete))).toBe(true)

      const m = await measure(page)
      const coarse = !!info.project.use.hasTouch
      const layout = expectedLayout(m.app, coarse)
      expect(m.layout).toBe(layout)
      expect(m.pointer).toBe(coarse ? "coarse" : "fine")

      expect(m.scroll.page, "the page overflows sideways").toBeLessThanOrEqual(0)
      expect(m.scroll.root, "the app overflows sideways").toBeLessThanOrEqual(0)

      const { V_AspectW, V_AspectH, V_Rounds } = manifest.view
      expect(Math.abs((m.screen.width * V_AspectH) / V_AspectW - m.screen.height), "image ratio").toBeLessThanOrEqual(1)
      for (const [a, b] of [
        [m.canvas.x, m.screen.x],
        [m.canvas.y, m.screen.y],
        [m.canvas.width, m.screen.width],
        [m.canvas.height, m.screen.height],
      ]) {
        expect(Math.abs(a! - b!)).toBeLessThanOrEqual(1)
      }
      expect(m.screen.x).toBeGreaterThanOrEqual(m.bezel.x)
      expect(m.screen.y).toBeGreaterThanOrEqual(m.bezel.y)
      expect(right(m.screen)).toBeLessThanOrEqual(right(m.bezel))
      expect(bottom(m.screen)).toBeLessThanOrEqual(bottom(m.bezel))

      expect(m.tiles.map((t) => t.round)).toEqual(Array.from({ length: V_Rounds }, (_, i) => i + 1))
      expect(m.tiles.map((t) => t.src)).toEqual(manifest.frames.map((f) => `/media/${f.F_Src.thumb}`))
      expect(m.tiles.every((t) => t.loaded)).toBe(true)
      for (let i = 1; i < m.tiles.length; i++) expect(m.tiles[i]!.x, `tile ${i + 1} sits after tile ${i}`).toBeGreaterThan(m.tiles[i - 1]!.x)

      const min = DEFAULTS["look.minTarget"]
      expect(m.controls.length).toBeGreaterThan(3)
      for (const c of m.controls) {
        expect(c.width, `${c.name} width`).toBeGreaterThanOrEqual(min)
        expect(c.height, `${c.name} height`).toBeGreaterThanOrEqual(min)
      }
      expect((m.strip ?? m.reel)!.height).toBeGreaterThanOrEqual(min)

      const regions = Object.entries(m.regions).filter(([, b]) => b.width > 1 && b.height > 1)
      for (const [i, [a, ra]] of regions.entries()) {
        for (const [b, rb] of regions.slice(i + 1)) expect(overlap(ra, rb), `${a} overlaps ${b}`).toBe(false)
      }

      checkArrangement(m, layout)
      await info.attach(`${device} ${size!.width}x${size!.height} ${media}`, { body: await page.screenshot(), contentType: "image/png" })
    })
  }

  test("the editor's accessibility tree", async ({ page, open, media }) => {
    const manifest = await manifestOf(page, VIEWS[media])
    await open()
    await expect(page.locator('[data-part="editor"]')).toMatchAriaSnapshot(`
      - banner:
        - heading "HK-Maxxing" [level=1]
      - main:
        - figure /Round 1 of ${manifest.view.V_Rounds}\\./
        - group "Transport":
          - img "Ambient audio level"
          - group "Playback":
            - button "Previous frame" [disabled]
            - button "Play" [pressed=false]
            - button "Next frame" [disabled]
          - button "Mute"
        - group:
          - slider "Timeline"
        - region "Inspector":
          - tablist "Inspector":
            - tab "Notes" [selected]
            - tab "Stats"
          - tabpanel "Notes"
    `)
    await expect(page.getByRole("slider", { name: "Timeline" })).toHaveAttribute("aria-valuetext", "Frame 1 of " + manifest.view.V_Rounds + ", 0:00.0")
  })

  test("axe finds nothing", async ({ page, open }) => {
    await open()
    await expect(page.locator("[data-layout]")).toBeVisible()
    const { violations } = await new AxeBuilder({ page }).include('[data-part="editor"]').analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([])
  })

  test("on phones the full list opens in the drawer", async ({ page, open }, info) => {
    test.skip(deviceOf(info) !== "iphone-16", "the phone card exists on phones only")
    await open()
    await page.getByRole("button", { name: "All notes" }).click()
    const drawer = page.getByRole("dialog", { name: "Notes" })
    await expect(drawer).toBeVisible()
    await expect(drawer.getByText("Nothing here yet.")).toBeVisible()
    await drawer.getByRole("button", { name: "Close" }).click()
    await expect(drawer).toBeHidden()
  })
})

test.describe("@perf", () => {
  // Chromium reports layout shifts; the rotation is the phone's own, so it runs on the touch-throttled profile.
  test("nothing shifts during load or across a rotation", async ({ page, open, browserName }, info) => {
    test.skip(browserName !== "chromium" || !info.project.name.startsWith("touch-throttled"), "layout-shift entries are Chromium's")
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

    await page.setViewportSize(devices["iPhone 16"].viewport)
    await open()
    await expect.poll(() => page.locator('[data-region="stage"] canvas').evaluate((c) => (c as HTMLCanvasElement).width), { timeout: 30_000 }).toBeGreaterThan(0)
    await page.waitForLoadState("networkidle")
    expect(await cls(), "during load").toEqual({ value: 0, sources: [] })

    await page.setViewportSize(devices["iPhone 16 landscape"].viewport)
    await expect(page.locator('[data-layout="short"]')).toBeVisible()
    await page.waitForTimeout(1000)
    expect(await cls(), "across the rotation").toEqual({ value: 0, sources: [] })
  })
})
