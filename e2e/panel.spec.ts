import type { Locator } from "@playwright/test"
import { DEFAULTS } from "../src/settings/file"
import { expect, pressSpace, test, VIEW } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { deviceOf, key, openCard, panel, press, showPanel, WEBKIT_DUPLICATE } from "./probes/panel"

const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`
const led = (target: Locator) => target.evaluate((el) => getComputedStyle(el, "::after").backgroundColor)

test.describe("@panel", () => {
  // PN1, from Figma.
  test("the header: a 5 px dot, then DEEPFRY in #1d1d1c and HERMENEUTICS in #8f8d87, with the title sized for the layout", async ({ page, open }, info) => {
    test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
    await open()
    const header = page.locator('[data-part="panel-header"]').filter({ visible: true }).first()
    await expect(header).toBeVisible()
    const dot = (await header.locator('[data-part="panel-dot"]').boundingBox())!
    expect([dot.width, dot.height]).toEqual([5, 5])
    const title = header.locator('[data-part="panel-title"]')
    await expect(title).toHaveText("DEEPFRY HERMENEUTICS", { useInnerText: true })
    const sheet = await page.locator('[data-layout="sheet"]').count() > 0
    await expect(title).toHaveCSS("font-size", sheet ? "10px" : "8px")
    await expect(title).toHaveCSS("font-weight", "500")
    await expect(title.locator("span").first()).toHaveCSS("color", rgb("#1d1d1c"))
    await expect(title.locator("span").last()).toHaveCSS("color", rgb("#8f8d87"))
  })

  // Leo: the dot is spec-01's power LED in the accent, lit and glowing while the stills play however they were started,
  // the kit's warm gray LED (#cfcdc7) at rest, and switched without a fade under reduced motion.
  test("the dot glows in the accent while the stills play, from the keyboard too, and rests gray when paused", async ({ page, open }, info) => {
    const dot = page.locator('[data-part="panel-dot"]').first()
    const toggle = async () => {
      if (info.project.use.hasTouch) await engine(page).send({ type: (await engine(page).position()).tag === "playing" ? "PAUSE" : "PLAY" })
      else await pressSpace(page)
    }
    await page.emulateMedia({ reducedMotion: "reduce" })
    await open()
    await engine(page).ready()
    await expect(dot).toHaveCSS("background-color", rgb("#cfcdc7"))
    await expect(dot).toHaveCSS("box-shadow", "none")
    await expect(dot).toHaveCSS("transition-duration", "0s")
    await toggle()
    await expect.poll(async () => (await engine(page).position()).tag).toBe("playing")
    await expect(dot).toHaveCSS("background-color", rgb(DEFAULTS["look.accent"]))
    // The kit's LED glow, in the accent.
    const glow = await page.evaluate((accent) => {
      const probe = document.body.appendChild(document.createElement("span"))
      probe.style.boxShadow = `0 0 4px 1px color-mix(in oklab, ${accent} 50%, transparent)`
      const shadow = getComputedStyle(probe).boxShadow
      probe.remove()
      return shadow
    }, DEFAULTS["look.accent"])
    await expect(dot).toHaveCSS("box-shadow", glow)
    await toggle()
    await expect.poll(async () => (await engine(page).position()).tag).toBe("paused")
    await expect(dot).toHaveCSS("background-color", rgb("#cfcdc7"))
    await expect(dot).toHaveCSS("box-shadow", "none")
  })

  // PN3: COLOR and DECAY, then LOGS, CONTRAST, COUNTS, both CONTRAST and LOGS, or all three.
  // The deprecated model badge must never appear, regardless of tab count.
  for (const [third, tabs] of [
    ["logs", ["Color", "Decay", "Logs"]],
    ["contrast", ["Color", "Decay", "Contrast"]],
    ["counts", ["Color", "Decay", "Counts"]],
    ["four", ["Color", "Decay", "Contrast", "Logs"]],
    ["five", ["Color", "Decay", "Contrast", "Logs", "Counts"]],
  ] as const) {
    test(`panel.third on ${third} gives the tabs ${tabs.join(", ")}`, async ({ page, settings }, info) => {
      test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
      const manifest = await manifestOf(page, VIEW)
      await settings({ "panel.third": third }, { tools: false })
      await showPanel(page)
      const p = panel(page)
      await expect(p.tabs.getByRole("tab")).toHaveText([...tabs])
      await expect(page.locator('[data-part="screen-tag"]'), "no redundant model badge").toHaveCount(0)
      if (tabs.includes("Contrast" as never)) {
        // The contrast measures lead the hidden ones in metrics.json's G_Order.
        const hidden = manifest.metrics.filter((m) => m.G_Tab === "hidden").toSorted((a, b) => a.G_Order - b.G_Order).slice(0, 3)
        await press(p.tab("Contrast"), info)
        expect(await p.tabPanel.locator('[data-part="readout"]').evaluateAll((els) => els.map((el) => el.getAttribute("data-metric")))).toEqual(hidden.map((m) => m.G_Id))
      }
      if (tabs.includes("Counts" as never)) {
        const labels = manifest.statLabels.filter((l) => l.L_Src !== "ram" && l.L_Id !== "chinese-chars")
        await press(p.tab("Counts"), info)
        await expect(p.tabPanel.locator('[data-part="readout"]')).toHaveCount(labels.length)
        if (!info.project.use.hasTouch) {
          // With nothing focusable inside, the list itself is the next tab stop, so a keyboard scrolls it where it overflows,
          // and its focus shows.
          await page.keyboard.press("Tab")
          const stop = p.tabPanel.locator('[data-kit="scroll-area-viewport"]')
          await expect(stop).toBeFocused()
          await expect(stop).toHaveCSS("outline-style", "solid")
        }
      }
    })
  }

  // PN6: Figma's labels, the narrative's names, or Figma's labels with both in the card.
  for (const names of ["narrative", "both"] as const) {
    test(`panel.names on ${names}`, async ({ page, settings }, info) => {
      test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
      const manifest = await manifestOf(page, VIEW)
      const spec = manifest.metrics.filter((m) => m.G_Tab === "color" && m.G_Alias).toSorted((a, b) => a.G_Order - b.G_Order)[0]!
      await settings({ "panel.names": names }, { tools: false })
      await showPanel(page)
      const name = panel(page).readout(spec.G_Id).locator('[data-kit="readout-name"]')
      if (names === "narrative") {
        await expect(name).toHaveText(spec.G_Alias!)
        return
      }
      await expect(name).toHaveText(spec.G_Name)
      if (info.project.use.hasTouch) await name.tap()
      else await name.hover()
      await expect(openCard(page)).toContainText(`${spec.G_Name} · ${spec.G_Alias}`)
    })
  }

  // PN12: LOUPE and BBOX hold a pressed state and light their LED; ABOUT opens the Dialog and holds none.
  test("BBOX lights its LED while pressed, and ABOUT opens About with no pressed state and its LED dark", async ({ page, open }, info) => {
    test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
    await open()
    const bbox = key(page, "Bbox")
    const about = key(page, "About")
    await expect(bbox).toHaveAttribute("aria-pressed", "false")
    const off = await led(bbox)
    expect(await led(about), "ABOUT's LED is dark").toBe(off)
    await press(bbox, info)
    await expect(bbox).toHaveAttribute("aria-pressed", "true")
    await expect.poll(() => led(bbox), { message: "BBOX's LED lights" }).not.toBe(off)

    await expect(about).not.toHaveAttribute("aria-pressed")
    await press(about, info)
    await expect(page.getByRole("dialog", { name: "About Deepfry Hermeneutics" })).toBeVisible()
    await expect(about).not.toHaveAttribute("aria-pressed")
    await page.keyboard.press("Escape")
    await expect(page.getByRole("dialog", { name: "About Deepfry Hermeneutics" })).toBeHidden({ timeout: 10_000 })
    expect(await led(about)).toBe(off)
  })
})
