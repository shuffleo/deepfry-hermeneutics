import { render, screen } from "@testing-library/react"
import { createAgent } from "@ui-sdk/react/agent"
import { describe, expect, it } from "vitest"
import type { Player } from "@/engine/player"
import { hkManifest, hkTimeline } from "@/model/fixtures"
import { ms } from "@/model/types"
import { EditorView } from "./Editor"

const agent = createAgent()

// Holds frame 1 and draws nothing: jsdom has no canvas.
const held = { state: { tag: "paused", at: ms(0) }, at: ms(0) } as const
const still: Player = {
  mount: () => () => {},
    timeline: () => hkTimeline,
  send: () => {},
  snapshot: () => held,
  subscribe: () => () => {},
  onTransport: () => () => {},
}

describe("the editor", () => {
  it("has the page wheel for its timeline, with its keys and the dedicated playback key (TL1, TR1)", () => {
    render(<EditorView manifest={hkManifest} player={still} />)
    expect(screen.getByRole("slider", { name: "Frames" })).toHaveAttribute("aria-valuenow", "1")
    for (const name of ["Previous page", "Next page"]) expect(screen.getByRole("button", { name })).toBeInTheDocument()
    for (const name of ["Previous frame", "Next frame"]) expect(screen.queryByRole("button", { name })).toBeNull()
    expect(screen.queryByRole("slider", { name: "Timeline" })).toBeNull()
    expect(screen.getByRole("button", { name: "Play" }).closest('[data-group="start"]')).not.toBeNull()
  })

  it("captions the stage with the round", () => {
    render(<EditorView manifest={hkManifest} player={still} />)
    // jsdom's name computation skips figcaption; the ARIA snapshot in e2e/layout.spec.ts checks the name itself.
    expect(screen.getByRole("figure")).toHaveTextContent("Round 1 of 50.")
  })

  it("lets an agent find every control by name and switch the screen's tab", async () => {
    render(<EditorView manifest={hkManifest} player={still} />)
    const components = agent.snapshot().filter((e) => !e.offPage && e.component !== "more" && e.component !== "closed")
    for (const entry of components) expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
    const labels = components.map((e) => e.label)
    for (const label of ["Frames", "Measures", "Loupe", "View"]) {
      expect(labels, `${label} is missing from the snapshot`).toContain(label)
    }
    expect(labels).not.toContain("Bbox")
    // The toolbar lists the keys it holds, ABOUT among them, for the agent to press.
    expect(components.find((e) => e.label === "View")).toMatchObject({ buttons: ["Loupe", "About"] })

    const result = await agent.act({ steps: [{ ref: "Measures", action: "setValue", args: ["Decay"] }] })
    expect(result.ok, result.error?.message).toBe(true)
    expect(screen.getByRole("tab", { name: "Decay" })).toHaveAttribute("aria-selected", "true")
  })

  it("has no mute key and no level meter", () => {
    const { container } = render(<EditorView manifest={hkManifest} player={still} />)
    expect(screen.queryByRole("button", { name: /mute|sound|audio/i })).toBeNull()
    expect(screen.queryByRole("img", { name: /audio|level/i })).toBeNull()
    expect(container.querySelector('[data-part="transport"] [data-kit="bar-graph"]')).toBeNull()
    expect(container.querySelector("video, audio")).toBeNull()
  })
})
