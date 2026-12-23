import { useLayoutEffect, useRef, type CSSProperties } from "react"
import { stageCover } from "@/model/geometry"
import { mediaUrl } from "@/model/media"
import { useSetting } from "@/settings/store"
import { useEditor } from "./context"
import { useStageView } from "./StageGestures"
import { lensAt, useLoupeController, useLoupeVisible } from "./loupe"
import { useReachedRound } from "./analyzer/playhead"
import "@/styles/fallback-picture.css"

// When WebGL cannot initialise, keep the actual current still and a genuine
// magnified image rather than the first low-resolution thumbnail. The original
// canvas/lens renderer remains unchanged on working WebGL devices.
export function FallbackPicture() {
  const { manifest } = useEditor()
  const round = useReachedRound()
  const frame = manifest.frames[round - 1]
  const view = useStageView()
  const cover = stageCover(manifest.view)
  const controller = useLoupeController()
  const visible = useLoupeVisible(controller)
  const rim = useSetting("loupe.rimPx")
  const color = useSetting("loupe.rimColor")
  const lens = useRef<HTMLDivElement>(null)
  const surface = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!visible) return
    const draw = () => {
      const p = controller.presented(), el = lens.current, frameEl = surface.current
      if (!p || !el || !frameEl) return
      const v = controller.view()
      const at = lensAt(p, v, controller.cover)
      const w = frameEl.clientWidth, h = frameEl.clientHeight
      const diameter = Math.max(1, p.r * 2 * w)
      const magnification = p.zoom * v.scale
      const imageWidth = w * controller.cover.x * magnification
      const imageHeight = h * controller.cover.y * magnification
      el.style.left = `${at.x * 100}%`
      el.style.top = `${at.y * 100}%`
      el.style.width = `${diameter + 2 * rim}px`
      el.style.scale = String(p.scale)
      el.style.opacity = String(p.opacity)
      el.style.backgroundSize = `${imageWidth}px ${imageHeight}px`
      el.style.backgroundPosition = `${diameter / 2 - p.x * imageWidth}px ${diameter / 2 - p.y * imageHeight}px`
    }
    draw()
    const off = controller.onFrame(draw)
    const ro = new ResizeObserver(draw)
    if (surface.current) ro.observe(surface.current)
    return () => { off(); ro.disconnect() }
  }, [visible, controller, rim])
  if (!frame) return null
  return <div ref={surface} data-part="fallback-picture" aria-hidden style={{ backgroundImage: `url(${JSON.stringify(mediaUrl(frame.F_Src.mid))})`, backgroundSize: "cover" }}>
    <img src={mediaUrl(frame.F_Src.full)} alt="" style={{ width: `${cover.x * 100}%`, height: `${cover.y * 100}%`, left: `${(1 - cover.x) * 50}%`, top: `${(1 - cover.y) * 50}%`, transform: `translate(${-view.x * view.scale * 100 / cover.x}%, ${-view.y * view.scale * 100 / cover.y}%) scale(${view.scale})` }} />
    {visible && <div ref={lens} data-part="fallback-lens" style={{ backgroundImage: `url(${JSON.stringify(mediaUrl(frame.F_Src.zoom))})`, borderWidth: rim, borderColor: color } as CSSProperties} />}
  </div>
}
