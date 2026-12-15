import { render, screen } from "@testing-library/react"
import { createAgent } from "@ui-sdk/react/agent"
import { describe, expect, it } from "vitest"
import type { Player } from "@/engine/player"
import { hkManifest } from "@/model/fixtures"
import { ms } from "@/model/types"
import { EditorView } from "./Editor"

const agent = createAgent()

// Holds frame 1 and draws nothing: jsdom has no canvas.
const held = { state: { tag: "paused", at: ms(0) }, at: ms(0) } as const
const still: Player = {
  mount: () => () => {},
  send: () => {},
  snapshot: () => held,
  subscribe: () => () => {},
  onTransport: () => () => {},
}

describe("the editor", () => {
  it("names the timeline with the frame and time, and the three transport keys", () => {
    render(<EditorView manifest={hkManifest} player={still} />)
    expect(screen.getByRole("slider", { name: "Timeline" })).toHaveAttribute("aria-valuetext", "Frame 1 of 50, 0:00.0")
    for (const name of ["Previous frame", "Next frame"]) {
      expect(screen.getByRole("button", { name })).toBeEnabled()
      expect(screen.getByRole("button", { name })).not.toHaveAttribute("aria-disabled")
    }
    expect(screen.getByRole("button", { name: "Play" })).toHaveAttribute("aria-pressed", "false")
  })

  it("captions the stage with the round", () => {
    render(<EditorView manifest={hkManifest} player={still} />)
    // jsdom's name computation skips figcaption; the ARIA snapshot in e2e/layout.spec.ts checks the name itself.
    expect(screen.getByRole("figure")).toHaveTextContent("Round 1 of 50.")
  })

  it("lets an agent find every control by name and switch the inspector", async () => {
    render(<EditorView manifest={hkManifest} player={still} />)
    const components = agent.snapshot().filter((e) => !e.offPage && e.component !== "more" && e.component !== "closed")
    for (const entry of components) expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
    const labels = components.map((e) => e.label)
    for (const label of ["Timeline", "Previous frame", "Play", "Next frame", "About", "Inspector"]) {
      expect(labels, `${label} is missing from the snapshot`).toContain(label)
    }

    const result = await agent.act({ steps: [{ ref: "Inspector", action: "setValue", args: ["Stats"] }] })
    expect(result.ok, result.error?.message).toBe(true)
    expect(screen.getByRole("tab", { name: "Stats" })).toHaveAttribute("aria-selected", "true")
  })

  it("has no mute key and no level meter", () => {
    const { container } = render(<EditorView manifest={hkManifest} player={still} />)
    expect(screen.queryByRole("button", { name: /mute|sound|audio/i })).toBeNull()
    expect(screen.queryByRole("img", { name: /audio|level/i })).toBeNull()
    expect(container.querySelector('[data-part="transport"] [data-kit="bar-graph"]')).toBeNull()
    expect(container.querySelector("video, audio")).toBeNull()
  })
})
