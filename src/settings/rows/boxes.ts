import { bool, defineRows, num, opt, pct, px, share, ms } from "../spec.ts"

export const rows = defineRows({
  "bbox.enabled": bool("ST1", "Enable BBOX controls and overlay", false),
  "bbox.show": opt("ST2", "Boxes shown", ["labels", "tags", "all"], "labels"),
  "bbox.minConf": num("ST2", "Box confidence floor", share(), 0.35),
  "overlay.strokePx": num("ST4", "Box stroke", px(0.5, 6, 0.5), 2),
  "overlay.fill": num("ST4", "Box fill", pct(0, 50), 12),
  "overlay.chips": bool("ST4", "Box label chips", true),
  "overlay.focusDim": num("ST4", "Linked focus · peer opacity", share(), 0.35),
  "overlay.focusChipDim": num("ST4", "Linked focus · chip opacity", share(), 0.45),
  "overlay.filterDim": num("ST4", "Chart excluded tag opacity", share(), 0.3),
  "overlay.focusMs": num("ST4", "Linked focus transition", ms(600), 120),
  "overlay.focusStroke": num("ST4", "Linked focus extra stroke", px(0, 5, 0.25), 1),
})
