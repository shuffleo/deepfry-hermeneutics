import { Tooltip, TooltipContent, TooltipShortcut, TooltipTrigger } from "@ui-sdk/react/tooltip"
import { useCallback, useEffect } from "react"
import { annotate, setAnnotate } from "@/app/annotate"
import { useEditor } from "@/app/context"
import { Button } from "@/kit/ui/button"
import { stampAt } from "@/model/annotate"
import { Entrance } from "./Entrance"
import { useAnnotationSession, useEditable } from "./session"

// DV5, DV6: the round 48 px Record key with its red dot. A press, or N, pauses playback, stamps the anchor under the
// playhead and opens a one-line finding there in the list; with one already open it returns focus to it.
export default function RecordKey() {
  const { player, timeline } = useEditor()
  const on = useEditable()
  useAnnotationSession()

  const record = useCallback(() => {
    if (annotate.get().editing?.mode === "record") {
      document.querySelector<HTMLElement>('[data-editing="record"] [data-part="finding-field"]')?.focus()
      return
    }
    player.send({ type: "PAUSE" })
    setAnnotate({ editing: { mode: "record", at: stampAt(timeline, player.snapshot().at) } })
  }, [player, timeline])

  useEffect(() => {
    setAnnotate({ record: on ? record : null })
    return () => setAnnotate({ record: null })
  }, [on, record])

  return (
    <Entrance on={on}>
      <Tooltip shortcut="n">
        <TooltipTrigger render={<Button round data-part="record" aria-label="Record a finding" tabIndex={on ? undefined : -1} onClick={record} />}>
          <span data-part="record-dot" aria-hidden />
        </TooltipTrigger>
        <TooltipContent data-kit="tooltip">
          Record a finding <TooltipShortcut />
        </TooltipContent>
      </Tooltip>
    </Entrance>
  )
}
