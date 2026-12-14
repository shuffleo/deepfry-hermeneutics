import { DEFAULTS } from "../src/settings/file"
import { expect, test, VIEWS } from "./fixtures"
import { manifestOf } from "./probes/engine"
import { ENDS, intro, introProjects, motionEngines, sampleMotion } from "./probes/intro"

test.describe("@delight", () => {
  test("DL1 off: the prompt shows whole at once, and Send breathes from the start", async ({ page, settings, media, browserName }, info) => {
    introProjects({ browserName }, info)
    const prompt = (await manifestOf(page, VIEWS[media])).frames[0]!.F_Prompt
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
})
