import { useEffect, useRef } from "react"
import { useEditor } from "@/app/context"
import type { Player } from "@/engine/player"
import { axisOf } from "@/model/anchor"
import { anchorAt } from "@/model/timeline"
import { round } from "@/model/types"
import { atAxis, type Scrub } from "./scrub"
import type { DemoStore } from "./settings"
import { demoStore } from "./store"
import { Tiles } from "./Tiles"

// TL7: the demo's reel, a native scroller of tiles in the view's ratio, padded so the first and last frame can reach
// the playhead fixed at its center. Hidden from assistive tech: the visually hidden Slider takes input.
export function Reel({ scrub }: { scrub: Scrub }) {
  const { player } = useEditor()
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => bindReel(scroller.current!, scrub, player, demoStore()), [scrub, player])
  return (
    <div data-part="reel" aria-hidden>
      <div data-part="reel-scroller" ref={scroller}>
        <Tiles />
      </div>
      <div data-part="reel-playhead" />
    </div>
  )
}

// The player writes the scroll while it owns the reel. A finger or the wheel takes the reel, its native scroll and
// momentum drive the playhead, and once the scroll idles the player settles on a frame and takes it back. Snapping is
// on only while the user scrolls, so the player's own writes never fight it.
function bindReel(el: HTMLElement, scrub: Scrub, player: Player, settings: DemoStore): () => void {
  const tileW = () => el.querySelector("[data-tile]")?.getBoundingClientRect().width || 1
  const snap = (on: boolean) => el.toggleAttribute("data-snap", on && settings.get()["reel.snap"])
  // Where the player last put the reel, at what tile width. Browsers round scroll positions, to whole pixels in WebKit.
  let wrote = { x: Number.NaN, tile: 0 }

  const follow = () => {
    if (scrub.owned()) return
    snap(false)
    const tile = tileW()
    const x = axisOf(anchorAt(player.timeline(), player.snapshot().at)) * tile
    if (Math.abs(el.scrollLeft - x) >= 0.5) el.scrollLeft = x
    wrote = { x, tile }
  }
  const take = (held: boolean) => {
    scrub.grab(held)
    snap(true)
  }
  const onScroll = () => {
    if (!scrub.owned()) {
      // A resize can clamp the scroll before the resize observer runs: the player puts the reel back.
      if (tileW() !== wrote.tile) return follow()
      // Any other scroll the player did not write is the user's, such as momentum still coasting after the idle
      // timer fired: it takes the reel back rather than leave it off the playhead.
      if (Math.abs(el.scrollLeft - wrote.x) <= 1) return
      take(false)
    }
    scrub.scrolled(atAxis(player.timeline(), el.scrollLeft / tileW()))
  }
  const onTouchStart = () => take(true)
  const onTouchEnd = (e: TouchEvent) => {
    if (e.touches.length === 0) scrub.letGo()
  }
  const onWheel = () => take(false)
  const onClick = (e: MouseEvent) => {
    const tile = (e.target as Element).closest<HTMLElement>("[data-tile]")
    if (tile) scrub.tap(round(Number(tile.dataset.round)))
  }

  const unsubscribe = player.subscribe(follow)
  const resized = new ResizeObserver(follow)
  resized.observe(el)
  follow()
  el.addEventListener("scroll", onScroll, { passive: true })
  el.addEventListener("touchstart", onTouchStart, { passive: true })
  el.addEventListener("touchend", onTouchEnd, { passive: true })
  el.addEventListener("touchcancel", onTouchEnd, { passive: true })
  el.addEventListener("wheel", onWheel, { passive: true })
  el.addEventListener("click", onClick)
  return () => {
    unsubscribe()
    resized.disconnect()
    el.removeEventListener("scroll", onScroll)
    el.removeEventListener("touchstart", onTouchStart)
    el.removeEventListener("touchend", onTouchEnd)
    el.removeEventListener("touchcancel", onTouchEnd)
    el.removeEventListener("wheel", onWheel)
    el.removeEventListener("click", onClick)
  }
}
