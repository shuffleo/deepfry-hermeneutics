import { useMemo, useRef } from "react"
import { Lcd } from "@/kit/ui/lcd"
import { findingOrder } from "@/model/notes"
import type { Note } from "@/model/types"
import { useEditor } from "../context"
import { useFollow } from "./follow"
import { useInspector } from "./inspect"
import { useActiveFindings } from "./playhead"
import { ScrollList } from "./ScrollList"

const frameOf = (n: Note) => `${String(n.N_At.round).padStart(2, "0")}${n.N_At.pos > 0 ? "+" : ""}`

// PN2, PN11: Leo's findings on the kit's LCD under FRAME and FINDING heads. Every finding on the anchor the playhead
// has reached is lit in the accent, and the list follows them. A tap goes to the finding's frame and, when it marks
// an area, opens the loupe there.
export function Findings() {
  const { manifest } = useEditor()
  const inspector = useInspector()
  const active = useActiveFindings()
  const lit = useMemo(() => new Set(active ? active.split(" ") : []), [active])
  const ordered = useMemo(() => findingOrder(manifest.notes), [manifest.notes])
  const viewport = useRef<HTMLDivElement>(null)
  useFollow(viewport, active ? active.split(" ")[0]! : null)
  return (
    <Lcd data-part="findings" size="md">
      <div data-part="findings-head" aria-hidden>
        <span>Frame</span>
        <span>Finding</span>
      </div>
      <ScrollList part="finding-scroll" viewport={viewport}>
        <ol data-part="finding-list" aria-label="Findings">
          {ordered.map((n) => (
            <li key={n.N_Id}>
              <button
                type="button"
                data-part="finding"
                data-row={n.N_Id}
                aria-current={lit.has(n.N_Id) ? "true" : undefined}
                onClick={() => inspector.tapNote(n)}
              >
                <span data-part="row-frame">{frameOf(n)}</span>
                <span data-part="row-text">
                  {n.N_Body.split(/\n+/).map((p, i) => (
                    <span key={i} data-part="paragraph">
                      {p}
                    </span>
                  ))}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </ScrollList>
    </Lcd>
  )
}
