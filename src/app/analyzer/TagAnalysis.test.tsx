import { act, fireEvent, render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { Player } from "@/engine/player"
import { hkManifest, hkTimeline } from "@/model/fixtures"
import { ms, round, type StatEvent, type StatLabel, type ViewManifest } from "@/model/types"
import { settingsStore } from "@/settings/store"
import { bbox } from "../bbox"
import { tagInteractionOf } from "../tagInteraction"
import { part as boxes } from "../stage/Boxes"
import { Editor } from "../context"
import { PanelCard } from "./Panel"
import { Analyzer } from "./Analyzer"
import { TagAnalysis } from "./TagAnalysis"
import type { ReactNode } from "react"
import type { Arrangement } from "../arrangement"
import { Screen } from "./Screen"

// jsdom has no Web Animations API; exercise sheet state without its presentation-only glide.
vi.mock("./glide", () => ({ boxesIn: () => null, glide: () => {} }))

const labels: StatLabel[] = [
  { L_Id: "building", L_Name: "building", L_NameHant: "大廈", L_Kind: "count", L_Src: "hand", L_Color: "#ad7f58" },
  { L_Id: "taxi", L_Name: "taxi", L_NameHant: "的士", L_Kind: "count", L_Src: "hand", L_Color: "#12a594" },
  { L_Id: "tram", L_Name: "tram", L_NameHant: "電車", L_Kind: "count", L_Src: "hand", L_Color: "#12a595" },
  { L_Id: "tag:person", L_Name: "person", L_Kind: "tag", L_Src: "ram", L_Color: "#0090ff" },
]
const box = (label: string, r: number): StatEvent => ({
  S_Label: label, S_At: { round: round(r), pos: 0 }, S_Box: { x: 0, y: 0, w: .1, h: .1 }, S_Src: "hand",
})
const manifest: ViewManifest = { ...hkManifest, statLabels: labels, stats: [box("building", 1), box("building", 2), box("building", 2), box("taxi", 2), box("tag:person", 1)] }
const held = { state: { tag: "paused", at: ms(0) }, at: ms(0) } as const
const still: Player = {
  mount: () => () => {}, timeline: () => hkTimeline, send: () => {},
  snapshot: () => held, subscribe: () => () => {}, onTransport: () => () => {},
}
function context(children: ReactNode, mobile = false, overrides: Partial<Arrangement> = {}, legacyTag = {}) {
  return <Editor.Provider value={{ ...legacyTag, manifest, timeline: hkTimeline, player: still, arrangement: { layout: mobile ? "sheet" : "split", device: mobile ? "phone" : "desktop", pointer: mobile ? "coarse" : "fine", chart: true, ...overrides } }}>{children}</Editor.Provider>
}
beforeEach(() => {
  history.replaceState(null, "", "/?devmode=true")
  settingsStore().set("bbox.enabled", true)
})
afterEach(() => {
  bbox.set(false)
  tagInteractionOf(still).reset()
  settingsStore().reset()
  history.replaceState(null, "", "/")
})

describe("semantic analysis displays", () => {
  it("reuses screen tabs and puts accumulated lines and the live figures in separate displays", () => {
    const { container } = render(context(<TagAnalysis />))
    const scope = screen.getByRole("tablist", { name: "Tag scope" })
    expect(within(scope).getAllByRole("tab").map((e) => e.textContent)).toEqual(["Current frame", "All frames", "All models"])
    expect(within(scope).getByRole("tab", { name: "Current frame" })).toHaveAttribute("data-part", "screen-tab")
    expect(container.querySelectorAll('[data-part="tag-analysis"] [data-kit="display"]')).toHaveLength(2)
    const line = container.querySelector('[data-part="tag-line"][data-label="building"]')
    expect(line).toHaveAttribute("stroke", "#ad7f58")
    expect(line).toHaveAttribute("stroke-opacity", "1")
    expect(container.querySelector('[data-part="tag-figures-scroll"] [data-label="building"] dd')).toHaveTextContent("1")
    expect(container.querySelector('[data-part="tag-categories"]')).toBeNull()
    expect(container.querySelector('[data-part="tag-line"][data-label="tram"]')).toBeNull()
    const zero = container.querySelector('[data-part="readout"][data-label="tram"]')!
    expect(zero.querySelector("dd")).toHaveTextContent("0")
    expect(within(zero as HTMLElement).queryByRole("button")).toBeNull()
    expect(container.querySelector('[data-label="tag:person"]')).toBeNull()
    expect(screen.getByText("Accumulated occurrences")).toBeVisible()
  })

  it("identifies lines by bilingual name on hover, and pins or clears the tooltip on click", () => {
    const { container } = render(context(<TagAnalysis />))
    const chart = container.querySelector<HTMLElement>("[data-tag-chart]")!
    vi.spyOn(chart, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 300, bottom: 100, width: 300, height: 100, toJSON: () => ({}) })
    fireEvent.pointerMove(chart, { clientX: 150, clientY: 25, pointerType: "mouse" })
    expect(screen.getByRole("tooltip")).toHaveTextContent("大廈 building")
    fireEvent.pointerLeave(chart)
    expect(screen.queryByRole("tooltip")).toBeNull()
    fireEvent.click(chart, { clientX: 150, clientY: 75 })
    expect(screen.getByRole("tooltip")).toHaveTextContent("的士 taxi")
    expect(screen.getByRole("button", { name: "Reset" })).toBeEnabled()
    fireEvent.pointerLeave(chart)
    expect(screen.getByRole("tooltip")).toHaveTextContent("的士 taxi")
    fireEvent.pointerMove(chart, { clientX: 150, clientY: 25, pointerType: "mouse" })
    expect(screen.getByRole("tooltip")).toHaveTextContent("大廈 building")
    fireEvent.pointerLeave(chart)
    expect(screen.getByRole("tooltip")).toHaveTextContent("的士 taxi")
    fireEvent.click(chart, { clientX: 150, clientY: 50 })
    expect(screen.queryByRole("tooltip")).toBeNull()
    fireEvent.keyDown(chart, { key: "ArrowDown" })
    expect(screen.getByRole("tooltip")).toHaveTextContent("大廈 building")
    fireEvent.keyDown(chart, { key: "Escape" })
    expect(screen.queryByRole("tooltip")).toBeNull()
    expect(screen.queryByRole("button", { name: "Reset" })).toBeNull()
  })

  it("toggles chart lines, keeps the counts, restores everything with Reset, and links tag focus to the boxes", () => {
    const Boxes = boxes.Component
    bbox.set(true)
    const { container } = render(context(<><div data-region="stage"><div data-kit="display"><canvas /><div data-layer="image"><Boxes /></div></div></div><TagAnalysis /></>))
    const row = container.querySelector<HTMLElement>('[data-part="tag-figures-scroll"] [data-label="building"]')!
    const line = () => container.querySelector('[data-part="tag-line"][data-label="building"]')
    const box = () => container.querySelector('[data-part="box"][data-label="building"]')
    const axis = () => Array.from(container.querySelectorAll('[data-part="tag-chart-axis"] span')).map(n => n.textContent)
    const taxi = () => container.querySelector('[data-part="tag-line"][data-label="taxi"]')
    const originalPath = taxi()?.getAttribute("d")
    expect(axis()).toEqual(["4", "2", "0"])
    expect(container.querySelector('[data-part="box"][data-label="tag:person"]')).toBeNull()
    const toggle = within(row).getByRole("button")
    expect(toggle).toHaveAttribute("aria-pressed", "true")
    expect(screen.queryByRole("button", { name: "Reset" })).toBeNull()
    fireEvent.pointerEnter(row, { pointerType: "mouse" })
    expect(row).toHaveAttribute("data-tag-active", "true")
    expect(line()).toHaveAttribute("data-tag-active", "true")
    expect(box()).toHaveAttribute("data-tag-active", "true")
    expect(container.querySelector('[data-part="tag-line"][data-label="taxi"]')).toHaveAttribute("data-tag-muted", "true")
    fireEvent.pointerLeave(row)
    expect(line()).not.toHaveAttribute("data-tag-active")
    act(() => tagInteractionOf(still).preview("stage", "building"))
    expect(row).toHaveAttribute("data-tag-active", "true")
    expect(line()).toHaveAttribute("data-tag-active", "true")
    act(() => tagInteractionOf(still).clear("stage"))
    fireEvent.click(toggle)
    expect(row).toHaveAttribute("data-tag-hidden", "true")
    expect(line()).toBeNull()
    expect(axis()).toEqual(["2", "1", "0"])
    expect(taxi()?.getAttribute("d")).not.toBe(originalPath)
    expect(taxi()?.getAttribute("d")).toMatch(/L300,50$/)
    expect(row.querySelector("dd")).toHaveTextContent("1")
    expect(box()).toBeInTheDocument()
    fireEvent.click(within(container.querySelector<HTMLElement>('[data-part="tag-figures-scroll"] [data-label="taxi"]')!).getByRole("button"))
    expect(taxi()).toBeNull()
    expect(axis()).toEqual(["2", "1", "0"])
    fireEvent.click(screen.getByRole("button", { name: "Reset" }))
    expect(line()).toBeInTheDocument()
    expect(axis()).toEqual(["4", "2", "0"])
    expect(taxi()?.getAttribute("d")).toBe(originalPath)
    expect(row).not.toHaveAttribute("data-tag-hidden")
    expect(toggle).toHaveAttribute("aria-pressed", "true")
    expect(screen.queryByRole("button", { name: "Reset" })).toBeNull()
  })

  it("hit-tests and reanchors pinned tooltips when the dominant line is hidden", () => {
    const { container } = render(context(<TagAnalysis />))
    const chart = container.querySelector<HTMLElement>("[data-tag-chart]")!
    vi.spyOn(chart, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 300, bottom: 100, width: 300, height: 100, toJSON: () => ({}) })
    fireEvent.click(chart, { clientX: 150, clientY: 75 })
    expect(screen.getByRole("tooltip").style.getPropertyValue("--tag-y")).toBe("75%")
    const row = container.querySelector<HTMLElement>('[data-part="tag-figures-scroll"] [data-label="building"]')!
    fireEvent.click(within(row).getByRole("button"))
    expect(screen.getByRole("tooltip").style.getPropertyValue("--tag-y")).toBe("50%")
    fireEvent.click(chart, { clientX: 150, clientY: 50 })
    expect(screen.queryByRole("tooltip")).toBeNull()
    fireEvent.pointerMove(chart, { clientX: 150, clientY: 50, pointerType: "mouse" })
    expect(screen.getByRole("tooltip")).toHaveTextContent("的士 taxi")
    fireEvent.pointerLeave(chart)
    fireEvent.pointerMove(chart, { clientX: 150, clientY: 75, pointerType: "mouse" })
    expect(screen.queryByRole("tooltip")).toBeNull()
  })

  it("shows monochrome category batteries only in aggregate views and toggles the ranked tag filter", () => {
    const { container } = render(context(<TagAnalysis />))
    fireEvent.click(screen.getByRole("tab", { name: "All frames" }))
    const building = screen.getByRole("button", { name: /Buildings & streets/ })
    expect(building).toHaveAttribute("aria-pressed", "false")
    expect(building.querySelector('[data-part="tag-category-name"]')?.firstElementChild).toHaveAttribute("lang", "zh-Hant-HK")
    expect(building.querySelectorAll('[data-part="tag-battery"] > span[data-lit]')).toHaveLength(26)
    expect(container.querySelector('[data-part="tag-line"]')).toBeNull()
    expect(container.querySelector('[data-part="tag-figures-scroll"] [data-label="building"] dd')).toHaveTextContent("3")
    fireEvent.click(building)
    expect(building).toHaveAttribute("aria-pressed", "true")
    expect(container.querySelector('[data-part="tag-figures-scroll"] [data-label="taxi"]')).toBeNull()
    fireEvent.click(building)
    expect(container.querySelector('[data-part="tag-figures-scroll"] [data-label="taxi"] dd')).toHaveTextContent("1")
    fireEvent.click(screen.getByRole("tab", { name: "All models" }))
    expect(screen.queryByText(/no comparable data|no compatible data/i)).toBeNull()
    expect(container.querySelector('[data-part="tag-model-meter"]')).toBeInTheDocument()
    expect(container.querySelector('[data-part="tag-figures-scroll"] [data-label="building"] dd')).toHaveTextContent("3")
  })

  it("never renders a model badge in the regular display in either arrangement", () => {
    const { container, rerender } = render(context(<Screen />, false, {}, { tag: "LEGACY MODEL BADGE" }))
    expect(container.querySelector('[data-part="screen-tag"]')).toBeNull()
    expect(screen.queryByText("LEGACY MODEL BADGE")).toBeNull()
    expect(screen.getByRole("tablist", { name: "Measures" })).toBeVisible()
    rerender(context(<Screen />, true, {}, { tag: "LEGACY MODEL BADGE" }))
    expect(container.querySelector('[data-part="screen-tag"]')).toBeNull()
    expect(screen.queryByText("LEGACY MODEL BADGE")).toBeNull()
    expect(screen.getByRole("tablist", { name: "Measures" })).toBeVisible()
  })

  it("shows Data and Notes without BBOX on the public editor even if the setting is on", () => {
    history.replaceState(null, "", "/")
    bbox.set(true)
    const { container } = render(context(<Analyzer />))
    expect(screen.getByRole("tablist", { name: "Measures" })).toBeVisible()
    expect(screen.getByRole("list", { name: "Findings" })).toBeVisible()
    expect(screen.queryByRole("button", { name: "Bbox" })).toBeNull()
    expect(container.querySelector('[data-part="box"]')).toBeNull()
  })

  it("disables the compact Tags overlay and toolbar key until the developer opts in", () => {
    settingsStore().set("bbox.enabled", false)
    const { container } = render(context(<Analyzer />, true))
    fireEvent.click(screen.getByRole("button", { name: "Show the analysis" }))
    expect(screen.queryByRole("radio", { name: "Tags" })).toBeNull()
    expect(container.querySelector('[data-part="box"]')).toBeNull()
    expect(screen.queryByRole("button", { name: "Bbox" })).toBeNull()
    act(() => settingsStore().set("bbox.enabled", true))
    fireEvent.click(screen.getByRole("radio", { name: "Tags" }))
    expect(container.querySelector('[data-part="box"]')).not.toBeNull()
    act(() => settingsStore().set("bbox.enabled", false))
    expect(screen.queryByRole("radio", { name: "Tags" })).toBeNull()
    expect(screen.getByRole("radio", { name: "Data" })).toBeChecked()
    expect(container.querySelector('[data-part="box"]')).toBeNull()
  })

  it("shows desktop Data and live tags with Notes disabled", () => {
    settingsStore().set("panel.notes", false)
    const { container } = render(context(<Analyzer />))
    expect(screen.getByRole("tablist", { name: "Measures" })).toBeVisible()
    expect(screen.getByLabelText("Current frame tag counts")).toBeVisible()
    expect(screen.queryByRole("tablist", { name: "Tag scope" })).toBeNull()
    expect(screen.queryByRole("list", { name: "Findings" })).toBeNull()
    expect(container.querySelector('[data-part="box"]')).toBeNull()
    act(() => bbox.set(true))
    expect(screen.getByRole("tablist", { name: "Tag scope" })).toBeVisible()
    expect(container.querySelector('[data-part="box"]')).not.toBeNull()
    act(() => bbox.set(false))
    expect(screen.getByLabelText("Current frame tag counts")).toBeVisible()
  })

  it.each([true, false])("defaults compact analysis to Tags without a Notes stop (sheet: %s)", (sheet) => {
    settingsStore().set("panel.notes", false)
    const { container } = render(context(<Analyzer />, sheet, { device: "phone", pointer: "coarse" }))
    if (sheet) fireEvent.click(screen.getByRole("button", { name: "Show the analysis" }))
    expect(screen.getByRole("radio", { name: "Tags" })).toHaveAttribute("aria-checked", "true")
    expect(screen.queryByRole("radio", { name: "Notes" })).toBeNull()
    expect(container.querySelector('[data-part="box"]')).not.toBeNull()
    expect(bbox.on()).toBe(false)
    fireEvent.click(screen.getByRole("radio", { name: "Data" }))
    expect(screen.getByRole("tablist", { name: "Measures" })).toBeVisible()
    expect(container.querySelector('[data-part="box"]')).toBeNull()
    act(() => bbox.set(true))
    expect(screen.getByRole("radio", { name: "Tags" })).toHaveAttribute("aria-checked", "true")
    expect(screen.queryByRole("tablist", { name: "Measures" })).toBeNull()
    expect(screen.queryByRole("tablist", { name: "Tag scope" })).toBeNull()
  })

  it("switches opt-in desktop Data and Notes to Tags with BBOX, then restores them", () => {
    render(context(<PanelCard page="Data" notes onPageChange={() => {}} />))
    expect(screen.getByRole("tablist", { name: "Measures" })).toBeVisible()
    expect(within(screen.getByRole("tablist", { name: "Measures" })).getAllByRole("tab").map(t => t.textContent)).toEqual(["Color", "Decay", "Contrast", "Logs"])
    expect(screen.getByRole("list", { name: "Findings" })).toBeVisible()
    act(() => bbox.set(true))
    expect(screen.getByRole("tablist", { name: "Tag scope" })).toBeVisible()
    expect(screen.queryByRole("tablist", { name: "Measures" })).toBeNull()
    expect(screen.queryByRole("list", { name: "Findings" })).toBeNull()
    act(() => bbox.set(false))
    expect(screen.getByRole("tablist", { name: "Measures" })).toBeVisible()
    expect(within(screen.getByRole("tablist", { name: "Measures" })).getAllByRole("tab").map(t => t.textContent)).toEqual(["Color", "Decay", "Contrast", "Logs"])
    expect(screen.getByRole("list", { name: "Findings" })).toBeVisible()
  })

  it("keeps the current-frame list unfiltered on compact layouts and restores the desktop scope and chart", () => {
    const { container, rerender } = render(context(<TagAnalysis />))
    fireEvent.click(screen.getByRole("tab", { name: "All frames" }))
    expect(container.querySelector('[data-part="tag-figures-scroll"] [data-label="building"] dd')).toHaveTextContent("3")
    const category = screen.getByRole("button", { name: /Buildings & streets/ })
    fireEvent.click(category)
    expect(container.querySelector('[data-part="tag-figures-scroll"] [data-label="taxi"]')).toBeNull()
    for (const overrides of [{ layout: "sheet" }, { device: "phone", pointer: "coarse" }, { device: "tablet", pointer: "coarse" }] as Partial<Arrangement>[]) {
      rerender(context(<TagAnalysis />, false, overrides))
      expect(container.querySelector('[data-tag-visualization]')).toBeNull()
      expect(container.querySelectorAll('[data-part="tag-analysis"] [data-kit="display"]')).toHaveLength(1)
      expect(container.querySelector('[data-part="tag-figures-scroll"] [data-label="building"] dd')).toHaveTextContent("1")
      expect(container.querySelector('[data-part="tag-figures-scroll"] [data-label="taxi"] dd')).toHaveTextContent("0")
    }
    rerender(context(<TagAnalysis />))
    expect(screen.getByRole("tab", { name: "All frames" })).toHaveAttribute("aria-selected", "true")
    expect(container.querySelectorAll('[data-part="tag-analysis"] [data-kit="display"]')).toHaveLength(2)
    expect(container.querySelector('[data-part="tag-figures-scroll"] [data-label="building"] dd')).toHaveTextContent("3")
  })

  it.each([false, true])("mobile Tags requests boxes without changing manual preference (%s)", (manual) => {
    settingsStore().set("panel.notes", true)
    bbox.set(manual)
    const { container } = render(context(<Analyzer />, true))
    const drawn = () => container.querySelectorAll('[data-part="box"]').length
    const open = () => fireEvent.click(screen.getByRole("button", { name: "Show the analysis" }))
    const close = () => fireEvent.click(screen.getByRole("button", { name: /^Close$/ }))
    const page = (name: string) => fireEvent.click(screen.getByRole("radio", { name }))
    expect(drawn()).toBe(manual ? 1 : 0)
    open()
    expect(drawn()).toBe(manual ? 1 : 0)
    page("Tags")
    expect(drawn()).toBe(1)
    expect(bbox.on()).toBe(manual)
    page("Notes")
    expect(drawn()).toBe(manual ? 1 : 0)
    page("Tags")
    expect(drawn()).toBe(1)
    page("Data")
    expect(drawn()).toBe(manual ? 1 : 0)
    page("Tags")
    close()
    expect(drawn()).toBe(manual ? 1 : 0)
    expect(bbox.on()).toBe(manual)
    open()
    expect(drawn()).toBe(1)
    close()
    expect(drawn()).toBe(manual ? 1 : 0)
  })

  it("keeps the temporary override in compact split layouts and releases it on desktop", () => {
    settingsStore().set("panel.notes", true)
    const { container, rerender } = render(context(<Analyzer />, false, { device: "tablet", pointer: "coarse" }))
    const drawn = () => container.querySelectorAll('[data-part="box"]').length
    expect(drawn()).toBe(0)
    fireEvent.click(screen.getByRole("radio", { name: "Tags" }))
    expect(drawn()).toBe(1)
    expect(bbox.on()).toBe(false)
    fireEvent.click(screen.getByRole("button", { name: "Bbox" }))
    expect(bbox.on()).toBe(true)
    fireEvent.click(screen.getByRole("radio", { name: "Notes" }))
    expect(drawn()).toBe(1)
    fireEvent.click(screen.getByRole("button", { name: "Bbox" }))
    expect(drawn()).toBe(0)
    fireEvent.click(screen.getByRole("radio", { name: "Tags" }))
    expect(drawn()).toBe(1)
    rerender(context(<Analyzer />))
    expect(drawn()).toBe(0)
    expect(screen.getByRole("tablist", { name: "Measures" })).toBeVisible()
    expect(screen.queryByRole("region", { name: "Tag analysis" })).toBeNull()
    expect(bbox.on()).toBe(false)
  })

  it("keeps the mobile sheet's Tags stop independent of BBOX and shows just one current-frame list", () => {
    settingsStore().set("panel.notes", true)
    const { container } = render(context(<Analyzer />, true))
    fireEvent.click(screen.getByRole("button", { name: "Show the analysis" }))
    expect(screen.getByRole("radio", { name: "Data" })).toHaveAttribute("aria-checked", "true")
    act(() => bbox.set(true))
    expect(screen.getByRole("tablist", { name: "Measures" })).toBeVisible()
    expect(within(screen.getByRole("tablist", { name: "Measures" })).getAllByRole("tab").map(t => t.textContent)).toEqual(["Color", "Decay", "Contrast", "Logs"])
    fireEvent.click(screen.getByRole("radio", { name: "Tags" }))
    expect(screen.queryByRole("tablist", { name: "Tag scope" })).toBeNull()
    const analysis = screen.getByRole("region", { name: "Tag analysis" })
    expect(analysis).toHaveAttribute("data-compact", "true")
    expect(analysis.querySelectorAll('[data-kit="display"]')).toHaveLength(1)
    expect(analysis.querySelectorAll('[data-kit="scroll-area-viewport"]')).toHaveLength(1)
    expect(analysis.querySelector('[data-tag-visualization]')).toBeNull()
    expect(analysis.querySelector('[data-part="tag-figure-toggle"]')).toBeNull()
    expect(container.querySelector('[data-part="tag-figures-scroll"] [data-label="building"] dd')).toHaveTextContent("1")
    expect(container.querySelectorAll('[data-part="box"]')).toHaveLength(1)
    act(() => bbox.set(false))
    expect(bbox.on()).toBe(false)
    expect(container.querySelectorAll('[data-part="box"]')).toHaveLength(1)
    expect(screen.getByLabelText("Current frame tag counts")).toBeVisible()
    fireEvent.click(screen.getByRole("radio", { name: "Notes" }))
    expect(screen.getByRole("list", { name: "Findings" })).toBeVisible()
    expect(container.querySelectorAll('[data-part="box"]')).toHaveLength(0)
    act(() => settingsStore().set("panel.notes", false))
    expect(screen.queryByRole("radio", { name: "Notes" })).toBeNull()
    expect(screen.queryByRole("list", { name: "Findings" })).toBeNull()
    expect(screen.getByRole("radio", { name: "Tags" })).toHaveAttribute("aria-checked", "true")
    expect(container.querySelectorAll('[data-part="box"]')).toHaveLength(1)
  })
})
