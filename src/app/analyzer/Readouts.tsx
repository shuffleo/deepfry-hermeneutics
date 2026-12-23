import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react"
import {
  createHoverCardController,
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
  type HoverCardOpenChangeReason,
  type HoverCardPayloadChangeReason,
} from "@ui-sdk/react/hover-card"
import { cardTitle, formatReadout, readoutName, shownValue, sideLine, type Names, type Side } from "@/model/metrics"
import type { MetricSpec } from "@/model/types"
import { useSetting } from "@/settings/store"
import { useEditor } from "../context"
import { loadEquations, useEquations, useEquationsWhenIdle } from "./equations"
import { useReachedRound } from "./playhead"

type Reason = HoverCardOpenChangeReason | HoverCardPayloadChangeReason
type Change = { reason: Reason; event?: Event; cancel(): void }

const byPointerOrFocus = (reason: Reason) => reason === "trigger-hover" || reason === "trigger-focus"
// The readout a trigger's event came from.
const metricOf = (event?: Event) => (event?.target instanceof Element ? event.target.closest("[data-metric]")?.getAttribute("data-metric") : null) ?? null

// PN4, PN5: three readouts for the frame the playhead has reached, each name opening a hover card with what the measure
// is, its formula as math, what higher and lower mean, and its source. Every name shares one card, so only one is ever
// open: the next name takes it over. A hover or focus that a later one has overtaken can't bring its card back once
// its delay runs out. On a touch screen a tap opens the card or closes it, and a tap anywhere else closes it. The
// card's words are also in the readout for screen readers, since a hover card is not announced.
export function Readouts({ metrics }: { metrics: readonly MetricSpec[] }) {
  const { manifest, arrangement } = useEditor()
  const names = useSetting("panel.names")
  const similarity = useSetting("metrics.similarity")
  const reached = useReachedRound()
  const touch = arrangement.pointer !== "fine"
  const [card] = useState(() => createHoverCardController<string>())
  // The name the reader means now: the last one the pointer entered, focus reached or a tap chose.
  const meant = useRef<string | null>(null)

  useEquationsWhenIdle()

  useEffect(() => {
    if (!touch) return
    const away = (e: PointerEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest('[data-kit="readout-name"], [data-hover-card]')) card.close()
    }
    document.addEventListener("pointerdown", away, true)
    return () => document.removeEventListener("pointerdown", away, true)
  }, [touch, card])

  const mean = (id: string) => {
    meant.current = id
    void loadEquations()
  }
  const tap = (id: string) => (e: MouseEvent<HTMLElement>) => {
    mean(id)
    if (card.isOpen() && card.getPayload() === id) card.close()
    else void card.open({ payload: id, anchor: e.currentTarget })
  }
  const onOpenChange = (open: boolean, d: Change) => {
    if (!open) return
    if (touch ? d.reason !== "imperative" : byPointerOrFocus(d.reason) && metricOf(d.event) !== meant.current) d.cancel()
  }
  const onPayloadChange = (payload: unknown, d: Change) => {
    if (byPointerOrFocus(d.reason) && payload !== meant.current) d.cancel()
  }

  return (
    <>
      <dl data-part="readouts">
        {metrics.map((spec) => {
          const stored = manifest.measures.find((m) => m.G_Id === spec.G_Id)?.G_Values[reached - 1]
          const value = stored === undefined ? undefined : shownValue(spec.G_Id, stored, similarity)
          const high = sideLine("Higher", spec.G_High)
          const low = sideLine("Lower", spec.G_Low)
          return (
            <div key={spec.G_Id} data-part="readout" data-metric={spec.G_Id} style={{ "--metric": spec.G_Color } as CSSProperties}>
              <dt>
                <HoverCardTrigger
                  controller={card}
                  payload={spec.G_Id}
                  data-kit="readout-name"
                  tabIndex={0}
                  onPointerEnter={(e) => e.pointerType !== "touch" && mean(spec.G_Id)}
                  onFocus={() => mean(spec.G_Id)}
                  onClick={touch ? tap(spec.G_Id) : undefined}
                >
                  <span>{readoutName(spec, names)}</span>
                </HoverCardTrigger>
              </dt>
              <dd>
                <span data-part="readout-value" title={value === undefined ? "Analysis pending for this frame" : undefined}>{value === undefined ? "–" : formatReadout(spec, value)}</span>
                <span className="sr-only">{` ${spec.G_What} ${high.side}${high.rest} ${low.side}${low.rest}`}</span>
              </dd>
            </div>
          )
        })}
      </dl>
      <HoverCard controller={card} onOpenChange={onOpenChange} onPayloadChange={onPayloadChange}>
        <HoverCardContent<string> data-kit="popover" data-hover-card side="top" sideOffset={16}>
          {(state) => {
            const spec = manifest.metrics.find((m) => m.G_Id === state.payload)
            return spec ? <Card key={spec.G_Id} spec={spec} names={names} /> : null
          }}
        </HoverCardContent>
      </HoverCard>
    </>
  )
}

const at = (i: number) => ({ "--i": i }) as CSSProperties

// The kit's gray LCD, printing its lines in turn. Keyed by measure, so the next one prints afresh.
function Card({ spec, names }: { spec: MetricSpec; names: Names }) {
  const equation = useEquations()?.[spec.G_Id]
  return (
    <div data-kit="hover-lcd" data-metric-card={spec.G_Id}>
      <strong style={at(0)}>{cardTitle(spec, names)}</strong>
      <p style={at(1)}>{spec.G_What}</p>
      {/* Generated MathML, from src/model/equations.ts by pnpm math; until its chunk lands, the lines stay empty. */}
      <div data-part="card-equation" style={at(2)} dangerouslySetInnerHTML={{ __html: equation?.display ?? "" }} />
      <p data-part="card-where" style={at(3)} dangerouslySetInnerHTML={{ __html: equation?.where ?? "" }} />
      <SideLine side="Higher" text={spec.G_High} i={4} />
      <SideLine side="Lower" text={spec.G_Low} i={5} />
      <span data-kit="hover-lcd-status" style={at(6)}>
        {spec.G_Cite}
      </span>
    </div>
  )
}

function SideLine({ side, text, i }: { side: Side; text: string; i: number }) {
  const line = sideLine(side, text)
  return (
    <p data-part="card-side" style={at(i)}>
      <b>{line.side}</b>
      {line.rest}
    </p>
  )
}
