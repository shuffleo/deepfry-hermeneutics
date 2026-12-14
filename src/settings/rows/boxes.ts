import { bool, defineRows, ms, num, opt, pct, px, share } from "../spec.ts"

export const rows = defineRows({
  "stats.segments": num("ST4", "Bar segments", { min: 4, max: 20, step: 1 }, 10),
  "stats.tweenMs": num("ST4", "Bar tween", ms(1000), 300),
  "stats.measure": opt(
    "ST5",
    "Chart measure",
    ["colorfulness", "harmony", "colorEntropy", "drift", "similarity", "quality", "rmsContrast", "nearBlack", "redCast", "chroma", "noise", "stepSsim"],
    "noise",
  ),
  "tags.minConf": num("ST6", "Tag confidence floor", share(), 0.4),
  "overlay.strokePx": num("ST8", "Box stroke", px(0.5, 6, 0.5), 2),
  "overlay.fill": num("ST8", "Box fill", pct(0, 50), 12),
  "overlay.chips": bool("ST8", "Box label chips", true),
})
