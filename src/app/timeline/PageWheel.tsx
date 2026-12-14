import { useEffect, useMemo, useRef } from "react"
import type { PlayerSnapshot } from "@/engine/player"
import { holdPointer, pagerHold } from "@/engine/shuttle"
import { PageWheel as Wheel } from "@/kit/ui/page-wheel"
import type { Dir } from "@/model/hold"
import { anchorAt, type Timeline } from "@/model/timeline"
import { round } from "@/model/types"
import { settingsStore } from "@/settings/store"
import { useEditor, usePlayhead } from "../context"
import "./pagewheel.css"

// The round under the playhead, or the one a fast scrub is heading for, so the drum never swings back mid-scrub.
function pageOf(tl: Timeline, snap: PlayerSnapshot): number {
  return anchorAt(tl, snap.state.tag === "settling" ? snap.state.to : snap.at).round
}

// The kit's previous and next keys, first and last in its row.
function keyDir(row: HTMLElement, target: EventTarget): Dir | null {
  const key = target instanceof Element ? target.closest('[data-kit="button"]') : null
  if (!key || !row.contains(key)) return null
  return key === row.querySelector('[data-kit="button"]') ? -1 : 1
}

// TL17, TL18: the kit's PageWheel in the filmstrip's place. Choosing a page fast-scrubs to that frame. The kit's keys
// repeat on their own fixed timing, so their presses are taken here before the kit sees them and run through
// HoldGesture as the transport keys do: a tap steps one frame, and a hold pages after hold.ms, then every
// pagewheel.repeatMs. A click with no pointer press behind it (Enter, Space, a screen reader) steps once.
export function PageWheel() {
  const { manifest, timeline, player } = useEditor()
  const snapshot = usePlayhead()
  const hold = useMemo(() => pagerHold((dir) => player.send({ type: "STEP", dir }), settingsStore()), [player])
  const letGo = useRef(() => {})
  const pressed = useRef(false)
  useEffect(
    () => () => {
      letGo.current()
      hold.dispose()
    },
    [hold],
  )
  return (
    <div
      data-part="pagewheel"
      onPointerDownCapture={(e) => {
        const dir = keyDir(e.currentTarget, e.target)
        if (dir === null) return
        e.stopPropagation()
        if (e.button !== 0 || !e.isPrimary) return
        pressed.current = true
        letGo.current()
        letGo.current = holdPointer(hold, dir, e.nativeEvent)
      }}
      onClickCapture={(e) => {
        const dir = keyDir(e.currentTarget, e.target)
        if (dir === null) return
        e.stopPropagation()
        e.preventDefault()
        const fromPointer = pressed.current && e.detail > 0
        pressed.current = false
        if (!fromPointer) player.send({ type: "STEP", dir })
      }}
      onContextMenuCapture={(e) => {
        if (keyDir(e.currentTarget, e.target) !== null) e.preventDefault()
      }}
    >
      <Wheel
        pageCount={manifest.view.V_Rounds}
        page={pageOf(timeline, snapshot)}
        onPageChange={(page) => player.send({ type: "TAP", to: round(page) })}
        label="Frames"
      />
    </div>
  )
}
