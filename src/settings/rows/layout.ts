import { defineRows, num, pct, px } from "../spec.ts"

export const rows = defineRows({
  "layout.phoneMaxW": num("L1", "Phone breakpoint, width", px(320, 1024), 600),
  "layout.shortMaxH": num("L1", "Short breakpoint, height", px(320, 800), 500),
  "layout.phone.stageMaxH": num("L3", "Phone stage height cap", pct(20, 80), 44),
  "layout.panel.minW": num("L5", "Inspector width, min", px(200, 480), 280),
  "layout.panel.vw": num("L5", "Inspector width, preferred", { min: 15, max: 50, step: 1, unit: "vw" }, 30),
  "layout.panel.maxW": num("L5", "Inspector width, max", px(300, 640), 420),
  "layout.topBarH.phone": num("L7", "Top bar, phone", px(40, 64), 44),
  "layout.topBarH.wide": num("L7", "Top bar, wider", px(40, 72), 48),
  "layout.transportH.phone": num("L7", "Transport, phone", px(44, 72), 52),
  "layout.transportH.wide": num("L7", "Transport, wider", px(48, 80), 60),
})
