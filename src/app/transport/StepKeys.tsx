import { useEffect, useMemo, useRef } from "react"
import { Button } from "@ui-sdk/react/button"
import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@ui-sdk/react/tooltip"
import { holdPointer, transportHold } from "@/engine/shuttle"
import type { Dir } from "@/model/hold"
import { settingsStore } from "@/settings/store"
import { useEditor } from "../context"
import { Icon, type IconName } from "../icons/Icon"
import type { TransportPart } from "./parts"
import "./step.css"

type StepKeyProps = { dir: Dir; label: string; shortcut: "left" | "right"; icon: IconName }

// A pointer press goes through HoldGesture: a tap steps on release, a long press shuttles until the pointer lifts,
// and the click after either is swallowed. A click with no pointer press behind it (Enter, Space, a screen reader)
// steps once. The arrows are bound in keys/step.ts.
function StepKey({ dir, label, shortcut, icon }: StepKeyProps) {
  const { player } = useEditor()
  const hold = useMemo(() => transportHold(player, settingsStore()), [player])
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
    <Tooltip shortcut={shortcut}>
      <TooltipTrigger
        render={
          <Button
            data-kit="rocker-part"
            data-part="step-key"
            aria-label={label}
            onPointerDown={(e) => {
              if (e.button !== 0 || !e.isPrimary) return
              pressed.current = true
              letGo.current()
              letGo.current = holdPointer(hold, dir, e.nativeEvent)
            }}
            onClick={(e) => {
              const fromPointer = pressed.current && e.detail > 0
              pressed.current = false
              if (!fromPointer) player.send({ type: "STEP", dir })
            }}
            onContextMenu={(e) => e.preventDefault()}
          />
        }
      >
        <Icon name={icon} />
      </TooltipTrigger>
      <TooltipContent data-kit="tooltip">
        {label} <TooltipShortcut />
      </TooltipContent>
    </Tooltip>
  )
}

const PreviousKey = () => <StepKey dir={-1} label="Previous frame" shortcut="left" icon="skip_previous" />
const NextKey = () => <StepKey dir={1} label="Next frame" shortcut="right" icon="skip_next" />

export const parts: TransportPart[] = [
  { slot: "center", order: 10, Component: PreviousKey },
  { slot: "center", order: 30, Component: NextKey },
]
