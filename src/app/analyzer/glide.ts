// The parts above the sheet that move when it rises or lowers.
const PARTS = ['[data-region="stage"]', '[data-region="timeline"]']

export type Boxes = Map<Element, DOMRect>

// Where each part shows now, mid-glide included.
export function boxesIn(root: HTMLElement | null): Boxes {
  const boxes: Boxes = new Map()
  for (const selector of PARTS) {
    const el = root?.querySelector(selector)
    if (el) boxes.set(el, el.getBoundingClientRect())
  }
  return boxes
}

// L9: when the sheet moves, the stage and the wheel row take their new places at once, so the canvas resizes a single
// time, and each is drawn gliding there from where it showed, on the sheet's own time and ease. The top bar fades in
// as it comes back.
export function glide(root: HTMLElement, from: Boxes, ms: number) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
  const easing = getComputedStyle(root).getPropertyValue("--ease-settle").trim() || "ease-out"
  for (const [el, was] of from) {
    for (const running of el.getAnimations()) running.cancel()
    const now = el.getBoundingClientRect()
    if (!el.isConnected || !now.width || !was.width) continue
    // Transforms turn about the centre, so the glide moves centre to centre.
    const [dx, dy, scale] = [was.x + was.width / 2 - now.x - now.width / 2, was.y + was.height / 2 - now.y - now.height / 2, was.width / now.width]
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(scale - 1) < 0.002) continue
    el.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${scale})` }, { transform: "none" }], { duration: ms, easing })
  }
  const top = root.querySelector('[data-region="top"]:not([hidden])')
  if (top && !top.getAnimations().length) top.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing })
}
