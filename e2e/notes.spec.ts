import { buildTimeline, msOf, type Timeline } from "../src/model/timeline"
import { round, type Anchor } from "../src/model/types"
import { expect, test, VIEWS } from "./fixtures"
import { engine, manifestOf } from "./probes/engine"
import { deviceOf, inspector, isPhone, WEBKIT_DUPLICATE } from "./probes/panel"
import { PERF_PROJECTS, throttle } from "./probes/perf"
import { SETTLE_MS, settledOn } from "./probes/timeline"

const waitFor = (browserName: string) => SETTLE_MS[browserName === "webkit" ? "webkit" : "default"]

async function setup(page: Parameters<typeof manifestOf>[0], media: keyof typeof VIEWS) {
  const manifest = await manifestOf(page, VIEWS[media])
  const tl: Timeline = buildTimeline(manifest.transitions)
  const note = (id: string) => manifest.notes.find((n) => n.N_Id === id)!
  return { manifest, tl, note }
}

test.describe("@notes", () => {
  // PN3: the row's tap is the strip's tap, a fast scrub to the note's anchor (TL7).
  test("tapping n003 fast-scrubs to its frame", async ({ page, open, media, browserName }, info) => {
    test.skip(media === "video" && browserName === "webkit", "@scrub taps in video mode on WebKit, and a row sends the same TAP")
    const { tl, note } = await setup(page, media)
    const n003 = note("n003")
    const p = inspector(page)
    await open()
    await engine(page).ready()
    await engine(page).reset()
    if (isPhone(info)) await page.getByRole("button", { name: "All notes" }).click()
    await p.noteRow("n003").click()
    await settledOn(page, tl, n003.N_At.round, waitFor(browserName))
    expect((await engine(page).transport()).map((e) => e.type), "a fast scrub, not a cut").toEqual(["scrub-start", "scrub-end"])
  })

  // PN2: the active note changes exactly at each anchor, the list keeps it in view, and the phone card shows it.
  test("during play the active note changes at its anchor", async ({ page, open, media, browserName }, info) => {
    test.skip(media === "video", "notes and anchors are the same in both modes; the tap above runs in video mode")
    test.skip(deviceOf(info) === "desktop-webkit", WEBKIT_DUPLICATE)
    const { tl, note } = await setup(page, media)
    const [before, next] = [note("n009"), note("n010")]
    const p = inspector(page)
    const timeout = waitFor(browserName)
    await open()
    await engine(page).ready()
    const start: Anchor = { round: round(next.N_At.round - 1), pos: 0.5 }
    await engine(page).send({ type: "TAP", to: start.round, pos: start.pos })
    await expect.poll(() => engine(page).position(), { timeout }).toMatchObject({ tag: "paused", at: msOf(tl, start) })

    const shown = isPhone(info) ? p.card : p.currentNote()
    await expect(shown).toHaveAttribute("data-note", before.N_Id, { timeout })
    if (isPhone(info)) await expect(p.card).toContainText(before.N_Body.split("\n")[0]!)

    // Which note shows, and where the playhead is, on every display frame while playback crosses the anchor.
    await page.evaluate(() => {
      const w = window as unknown as { __notes: { note: string | null; at: number }[]; __notesRaf: number }
      w.__notes = []
      const tick = () => {
        const el = document.querySelector('[data-part="note-row"][aria-current="true"], [data-part="phone-card"]')
        w.__notes.push({ note: el?.getAttribute("data-note") ?? null, at: window.__hkEngine!.position().at })
        w.__notesRaf = requestAnimationFrame(tick)
      }
      tick()
    })
    await engine(page).send({ type: "PLAY" })
    await expect(shown).toHaveAttribute("data-note", next.N_Id, { timeout })
    await engine(page).send({ type: "PAUSE" })
    const samples = await page.evaluate(() => {
      const w = window as unknown as { __notes: { note: string | null; at: number }[]; __notesRaf: number }
      cancelAnimationFrame(w.__notesRaf)
      return w.__notes
    })
    const anchor = msOf(tl, next.N_At)
    expect(samples.filter((s) => s.note === next.N_Id && s.at < anchor), `${next.N_Id} never shows before ${anchor} ms`).toEqual([])

    if (isPhone(info)) {
      await expect(p.card).toContainText(next.N_Body.split("\n")[0]!)
    } else {
      const viewport = page.locator('[data-part="notes-list"] [data-kit="scroll-area-viewport"]')
      const [row, view] = [await p.currentNote().boundingBox(), await viewport.boundingBox()]
      expect(row!.y, "PN2 keeps the active row in view").toBeGreaterThanOrEqual(view!.y - 1)
      expect(row!.y + row!.height).toBeLessThanOrEqual(view!.y + view!.height + 1)
    }
  })
})

// tap-scrub through the note rows: the probe page's arithmetic, on taps the rows send.
test.describe("@perf", () => {
  test("a note tap meets tap-scrub", async ({ page, open, media, browserName }, info) => {
    const project = info.project.name.split(":")[0]!
    test.skip(!PERF_PROJECTS.includes(project), "perf runs on the perf projects")
    test.skip(browserName === "webkit", "software WebKit draws about one frame a second, too few to count the frames between")
    test.setTimeout(180_000)
    const touch = project === "touch-throttled"
    const { manifest, tl } = await setup(page, media)
    if (touch) await throttle(await page.context().newCDPSession(page))
    await open()
    await engine(page).ready()
    if (touch) await page.getByRole("button", { name: "All notes" }).click()
    const targets = Object.fromEntries(manifest.notes.map((n) => [n.N_Id, msOf(tl, n.N_At)]))
    const starts = manifest.frames.map((f) => msOf(tl, { round: f.F_Round, pos: 0 }))
    const taps = await page.evaluate(
      async ({ targets, starts }) => {
        const e = window.__hkEngine!
        const frame = () => new Promise((r) => requestAnimationFrame(r))
        const out: { id: string; firstMs: number; fps: number; holdMs: number; lateMs: number; on: boolean }[] = []
        // Every note but the first, forward then back, so each tap starts at the note before it.
        const ids = Object.keys(targets).slice(1)
        const order = [...ids, ...[...ids].reverse()]
        for (const id of order) {
          const target = targets[id]!
          const from = e.position().at
          if (from === target) continue
          e.reset()
          const t0 = performance.now()
          ;(document.querySelector(`[data-part="note-row"][data-note="${id}"]`) as HTMLElement).click()
          let end = null
          for (let i = 0; i < 600 && !end; i++) {
            await frame()
            const f = e.presented().at(-1)
            if (e.position().tag === "paused" && f?.source === "still" && starts.includes(f.shown)) end = f
          }
          if (!end) throw new Error(`${id} never landed`)
          const ran = e.transport()
          const ranMs = (ran.find((t) => t.type === "scrub-end")?.ts ?? end.ts) - (ran.find((t) => t.type === "scrub-start")?.ts ?? t0)
          const shown = e.presented().filter((f) => f.ts >= t0 && f.ts <= end.ts)
          let distinct = 0
          let hold = 0
          let prev: (typeof shown)[number] | null = null
          for (const f of shown) {
            if (prev && f.shown === prev.shown) continue
            if (prev) hold = Math.max(hold, f.ts - prev.ts)
            distinct++
            prev = f
          }
          const first = shown.find((f) => Math.abs(f.shown - target) < Math.abs(from - target))
          out.push({
            id,
            firstMs: first ? first.ts - t0 : Infinity,
            fps: end.ts > t0 ? (distinct / (end.ts - t0)) * 1000 : 0,
            holdMs: hold,
            lateMs: end.ts - t0 - ranMs,
            on: end.shown === target,
          })
        }
        return out
      },
      { targets, starts },
    )
    const sorted = taps.map((t) => t.firstMs).sort((a, b) => a - b)
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))]!
    const limit = touch ? { firstMs: 80, fps: 24 } : { firstMs: 50, fps: 30 }
    await info.attach("note taps", { body: JSON.stringify(taps, null, 2), contentType: "application/json" })
    expect.soft(p95, "tap-scrub: first frame toward the note, p95").toBeLessThanOrEqual(limit.firstMs)
    expect.soft(Math.min(...taps.map((t) => t.fps)), "tap-scrub: distinct frames per second").toBeGreaterThanOrEqual(limit.fps)
    expect.soft(Math.max(...taps.map((t) => t.holdMs)), "tap-scrub: longest held frame").toBeLessThanOrEqual(100)
    expect.soft(taps.filter((t) => t.lateMs > 100).map((t) => t.id), "tap-scrub: late taps").toEqual([])
    expect.soft(taps.filter((t) => !t.on).map((t) => t.id), "tap-scrub: taps that landed elsewhere").toEqual([])
  })
})
