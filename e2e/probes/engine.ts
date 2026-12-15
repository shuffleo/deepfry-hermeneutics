import { expect, type Page } from "@playwright/test"
import type { EngineProbe, PresentedFrame } from "../../src/engine/probe"
import type { PlayerInput } from "../../src/engine/player"
import { parseManifest, parseRegistry } from "../../src/model/schema"
import { buildTimeline, type Timeline } from "../../src/model/timeline"
import type { ViewManifest } from "../../src/model/types"
import { DEFAULTS } from "../../src/settings/file"

export async function manifestOf(page: Page, view: string): Promise<ViewManifest> {
  const registry = parseRegistry(await (await page.request.get("/media/registry.json")).json())
  const entry = registry.views.find((v) => v.V_Key === view)!
  return parseManifest(await (await page.request.get(`/media/${entry.V_Manifest}`)).json())
}

// The timeline the player builds for a view at the committed play.frameMs.
export function timelineFor(manifest: ViewManifest): Timeline {
  return buildTimeline(manifest.view.V_Rounds, DEFAULTS["play.frameMs"])
}

// The engine's probe hook, read from the page.
export function engine(page: Page) {
  return {
    position: () => page.evaluate(() => window.__hkEngine!.position()),
    timeline: () => page.evaluate(() => window.__hkEngine!.timeline()),
    send: (e: PlayerInput) => page.evaluate((e) => window.__hkEngine!.send(e), e),
    last: () => page.evaluate(() => window.__hkEngine?.presented().at(-1) ?? null),
    presented: () => page.evaluate(() => [...window.__hkEngine!.presented()]),
    transport: () => page.evaluate(() => [...window.__hkEngine!.transport()]),
    metrics: () => page.evaluate(() => window.__hkEngine!.metrics()),
    stage: () => page.evaluate(() => window.__hkEngine!.stage()),
    capture: (rows?: number) => page.evaluate((rows) => window.__hkEngine!.capture(rows), rows),
    reset: () => page.evaluate(() => window.__hkEngine!.reset()),
    // Waits until the stage has drawn its first frame.
    ready: () => expect.poll(() => page.evaluate(() => window.__hkEngine?.presented().length ?? 0), { timeout: 30_000 }).toBeGreaterThan(0),
  }
}

export type { EngineProbe, PresentedFrame }
