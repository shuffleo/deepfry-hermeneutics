import { useEffect, useMemo, useRef, useSyncExternalStore } from "react"
import { holdPointer, transportHold } from "@/engine/shuttle"
import { soundFor } from "@/kit/lib/sound"
import { PageWheel as Wheel } from "@/kit/ui/page-wheel"
import type { Dir } from "@/model/hold"
import { anchorAt } from "@/model/timeline"
import { round } from "@/model/types"
import { settingsStore } from "@/settings/store"
import { useEditor } from "../context"
import "./pagewheel.css"

// The kit's previous and next keys, first and last in its row.
function keyDir(row: HTMLElement, target: EventTarget): Dir | null {
  const key = target instanceof Element ? target.closest('[data-kit="button"]') : null
  if (!key || !row.contains(key)) return null
  return key === row.querySelector('[data-kit="button"]') ? -1 : 1
}

// TL1, TL3: the kit's PageWheel is the analyzer's timeline, one page per frame, turned to the round under the
// playhead. Choosing a page seeks: the stage crossfades to that frame at once.
// TL4: the kit's keys repeat on their own timing, so their presses are taken here before the kit sees them and run
// through the HoldGesture the arrow keys use: a tap steps one frame, a hold past hold.ms shuttles until release (TR3)
// and lands on a still (TR4). A click with no pointer press behind it (Enter, Space, a screen reader) steps once.
export function PageWheel() {
  const { manifest, timeline, player } = useEditor()
  // The round alone, so playback renders the wheel once a frame rather than on every tick.
  const page = useSyncExternalStore(player.subscribe, () => anchorAt(timeline, player.snapshot().at).round)
  const hold = useMemo(() => transportHold(player, settingsStore()), [player])
  const letGo = useRef(() => {})
  const pressed = useRef(false)

  // The externally driven wheel is silent in the kit. Give running transport its detent sound without vibrating.
  useEffect(() => {
    let previous = anchorAt(timeline, player.snapshot().at).round
    return player.subscribe(() => {
      const { at, state } = player.snapshot()
      const next = anchorAt(timeline, at).round
      if (next === previous) return
      previous = next
      if ((state.tag === "playing" || state.tag === "shuttling") && navigator.userActivation?.hasBeenActive !== false) {
        soundFor("selection")
      }
    })
  }, [player, timeline])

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
        page={page}
        onPageChange={(page) => player.send({ type: "TAP", to: round(page) })}
        label="Frames"
      />
    </div>
  )
}
