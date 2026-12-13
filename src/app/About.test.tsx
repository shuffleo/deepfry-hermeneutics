import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createAgent } from "@ui-sdk/react/agent"
import { useShortcut } from "@ui-sdk/react/shortcuts"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { Player } from "@/engine/player"
import { hkManifest } from "@/model/fixtures"
import type { PlayerEvent } from "@/model/player"
import { ms } from "@/model/types"
import { settingsStore } from "@/settings/store"
import { EditorView } from "./Editor"

const agent = createAgent()
const TITLE = "About HK-Maxxing"

const held = { state: { tag: "paused", at: ms(0) }, at: ms(0) } as const

function recordingPlayer() {
  const events: PlayerEvent[] = []
  const player: Player = {
    mount: () => () => {},
    send: (e) => void events.push(e),
    snapshot: () => held,
    subscribe: () => () => {},
    onTransport: () => () => {},
  }
  return { player, events }
}

// A page shortcut like the keymap's, registered beside the editor.
function PageKey({ onPress }: { onPress: () => void }) {
  useShortcut("k", onPress)
  return null
}

afterEach(() => settingsStore().reset())

describe("About", () => {
  it("turns the keymap off while it is open and back on the moment it starts closing", async () => {
    const user = userEvent.setup()
    const pressed = vi.fn()
    render(
      <>
        <EditorView manifest={hkManifest} player={recordingPlayer().player} />
        <PageKey onPress={pressed} />
      </>,
    )
    await user.keyboard("k")
    expect(pressed).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole("button", { name: "About" }))
    const dialog = await screen.findByRole("dialog", { name: TITLE })
    await user.keyboard("k")
    expect(pressed, "the keymap is off while About is open").toHaveBeenCalledTimes(1)

    await user.keyboard("{Escape}")
    await user.keyboard("k")
    expect(pressed, "the keymap is back as soon as About starts closing").toHaveBeenCalledTimes(2)
    await waitFor(() => expect(dialog).not.toBeInTheDocument())
    expect(screen.getByRole("button", { name: "About" })).toHaveFocus()
  })

  it("closes with its close key and returns focus to the About key", async () => {
    const user = userEvent.setup()
    render(<EditorView manifest={hkManifest} player={recordingPlayer().player} />)
    await user.click(screen.getByRole("button", { name: "About" }))
    const dialog = await screen.findByRole("dialog", { name: TITLE })
    await user.click(within(dialog).getByRole("button", { name: "Close" }))
    await waitFor(() => expect(dialog).not.toBeInTheDocument())
    expect(screen.getByRole("button", { name: "About" })).toHaveFocus()
  })

  it("pauses playback when it opens (AB1)", async () => {
    const user = userEvent.setup()
    const { player, events } = recordingPlayer()
    render(<EditorView manifest={hkManifest} player={player} />)
    await user.click(screen.getByRole("button", { name: "About" }))
    await screen.findByRole("dialog", { name: TITLE })
    expect(events.filter((e) => e.type === "PAUSE")).toEqual([{ type: "PAUSE", now: expect.any(Number) }])
  })

  it("leaves playback alone with about.pauses off", async () => {
    settingsStore().set("about.pauses", false)
    const user = userEvent.setup()
    const { player, events } = recordingPlayer()
    render(<EditorView manifest={hkManifest} player={player} />)
    await user.click(screen.getByRole("button", { name: "About" }))
    await screen.findByRole("dialog", { name: TITLE })
    expect(events.filter((e) => e.type === "PAUSE")).toEqual([])
  })

  it("lets an agent open it by its key, find it by its title and close it", async () => {
    render(<EditorView manifest={hkManifest} player={recordingPlayer().player} />)
    const opened = await agent.act({ steps: [{ ref: "About", action: "press" }] })
    expect(opened.ok, opened.error?.message).toBe(true)
    const dialog = await screen.findByRole("dialog", { name: TITLE })

    const components = agent.snapshot().filter((e) => !e.offPage && e.component !== "more" && e.component !== "closed")
    for (const entry of components) expect(entry.label, `${entry.component} ${entry.ref} has no name`).toBeTruthy()
    const labels = components.map((e) => e.label)
    for (const label of [TITLE, "Close"]) expect(labels, `${label} is missing from the snapshot`).toContain(label)

    const closed = await agent.act({ steps: [{ ref: TITLE, action: "setOpen", args: [false] }] })
    expect(closed.ok, closed.error?.message).toBe(true)
    await waitFor(() => expect(dialog).not.toBeInTheDocument())
  })
})
