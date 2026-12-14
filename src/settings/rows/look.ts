import { bool, color, defineRows, num, opt, px, share } from "../spec.ts"

export const rows = defineRows({
  "look.keyL": num("LK2", "Key color lightness", share(), 0.24),
  "look.keyC": num("LK2", "Key color chroma", share(0.005, 0, 0.4), 0),
  "look.keyH": num("LK2", "Key color hue", { min: 0, max: 360, step: 1, unit: "°" }, 0),
  "look.accent": color("LK3", "Accent", "#ff2d00"),
  "look.playhead": color("LK3", "Playhead", "#ffffff"),
  "look.minTarget": num("LK5", "Minimum target", px(40, 64), 40),
  "panel.rowH": num("LK5", "Finding row height", px(40, 64), 40),
  "look.font": opt("LK6", "Panel type", ["spec", "azeret"], "spec"),
  "look.typeScale": num("LK6", "Panel type scale", { min: 1, max: 1.5, step: 0.05 }, 1),
  "look.haptics": bool("LK7", "Haptics", true),
  "look.activeRow": color("LK12", "Active finding", "#ff2d00"),
})
