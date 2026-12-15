import { defineRows, ease, ms, num, px, share, times } from "../spec.ts"

export const rows = defineRows({
  "zoom.max": num("ZM2", "Max zoom", times(2, 8, 0.5), 4),
  "zoom.doubleTap": num("ZM3", "Double tap zoom", times(1.5, 8, 0.1), 2.5),
  "zoom.animMs": num("ZM3", "Double tap time", ms(600, 10, 100), 260),
  "zoom.ease": ease("ZM3", "Double tap ease", [0.2, 0.8, 0.2, 1]),
  "zoom.rubber": num("ZM4", "Rubber band c", share(0.01, 0.1, 1), 0.55),
  "zoom.decel": num("ZM9", "Deceleration per ms", share(0.0001, 0.99, 0.9999), 0.998),
  "zoom.doubleTapMs": num("ZM8", "Double tap window", ms(500, 10, 150), 300),
  "zoom.doubleTapSlopPx": num("ZM8", "Double tap slop", px(4, 60), 24),
})
