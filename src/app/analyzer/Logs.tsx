import { useRef } from "react"
import { round } from "@/model/types"
import { useEditor } from "../context"
import { useFollow } from "./follow"
import { useReachedRound } from "./playhead"
import { ScrollList } from "./ScrollList"

// PN8: the 50 prompts in order, the current one lit and kept in view. A tap goes to that frame.
export function Logs() {
  const { manifest, player } = useEditor()
  const reached = useReachedRound()
  const viewport = useRef<HTMLDivElement>(null)
  useFollow(viewport, String(reached))
  return (
    <ScrollList part="logs" viewport={viewport} end="fade">
      <ol data-part="log-list" aria-label="Prompts">
        {manifest.frames.map((f) => (
          <li key={f.F_Round}>
            <button
              type="button"
              data-part="log-row"
              data-row={f.F_Round}
              aria-current={f.F_Round === reached ? "true" : undefined}
              onClick={() => player.send({ type: "TAP", to: round(f.F_Round) })}
            >
              <span data-part="row-frame">{String(f.F_Round).padStart(2, "0")}</span>
              <span data-part="row-text">{f.F_Prompt}</span>
            </button>
          </li>
        ))}
      </ol>
    </ScrollList>
  )
}
