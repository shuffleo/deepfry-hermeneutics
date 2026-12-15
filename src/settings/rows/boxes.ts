import { bool, defineRows, num, opt, pct, px, share } from "../spec.ts"

export const rows = defineRows({
  "bbox.show": opt("ST2", "Boxes shown", ["labels", "tags", "all"], "labels"),
  "bbox.minConf": num("ST2", "Box confidence floor", share(), 0.35),
  "overlay.strokePx": num("ST4", "Box stroke", px(0.5, 6, 0.5), 2),
  "overlay.fill": num("ST4", "Box fill", pct(0, 50), 12),
  "overlay.chips": bool("ST4", "Box label chips", true),
})
