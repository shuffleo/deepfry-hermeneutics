import { bool, defineRows, num, px } from "../spec.ts"

export const rows = defineRows({
  "layout.splitMinW": num("L1", "Split from width", px(480, 1400), 700),
  "layout.splitMinAspect": num("L1", "Split from width ÷ height", { min: 0.5, max: 2, step: 0.05 }, 0.9),
  "layout.padTop": num("L4", "Page padding, top", px(0, 64), 28),
  "layout.pad": num("L4", "Page padding", px(0, 48), 16),
  "layout.cardGap": num("L4", "Gap between cards", px(0, 48), 12),
  "layout.panelW": num("L6", "Panel card width", px(280, 480), 336),
  "layout.topBarH": num("L10", "Sheet top bar", px(48, 96), 64),
  "layout.wheelRowH": num("L10", "Page wheel row", px(48, 96), 64),
  "layout.chartMinH": num("L11", "Chart from height", px(320, 1200), 600),
  "panel.phoneChart": bool("L11", "Mini chart in the sheet", true),
})
