import { bool, color, defineRows, num, px, share } from "../spec.ts"

export const rows = defineRows({
  "look.keyL": num("LK2", "Key color lightness", share(), 0.24),
  "look.keyC": num("LK2", "Key color chroma", share(0.005, 0, 0.4), 0),
  "look.keyH": num("LK2", "Key color hue", { min: 0, max: 360, step: 1, unit: "°" }, 0),
  "look.playhead": color("LK3", "Playhead", "#ffffff"),
  "look.skimmer": color("LK3", "Skimmer", "#ff453a"),
  "look.minTarget": num("LK5", "Minimum target", px(40, 64), 40),
  "look.haptics": bool("LK7", "Haptics", true),
})
