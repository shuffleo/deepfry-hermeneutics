/* Based on AnimatedList from Magic UI (MIT, © Magic UI, https://github.com/magicuidesign/magicui at 56da040), whose
   each new item grows in from its top edge with its opacity. Here a row starts at a scale near 1 and enters on the
   send's own duration and ease, on a GSAP timeline. */
export type RowEnter = { scale: number; ms: number }

type Timeline = {
  fromTo(target: Element, from: object, to: object, at?: number): unknown
}

// IN18: a new row of the thread grows from `scale` at its top left corner, the reply's side, as it fades in.
export function enterRow(tl: Timeline, el: Element, r: RowEnter, ease: (t: number) => number, at = 0) {
  tl.fromTo(
    el,
    { scale: r.scale, opacity: 0, transformOrigin: "0% 0%" },
    { scale: 1, opacity: 1, duration: r.ms / 1000, ease, clearProps: "transform,transformOrigin" },
    at,
  )
}
