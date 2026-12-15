import { bool, defineRows, num, share, times } from "../spec.ts"

export const rows = defineRows({
  "hover.enabled": bool("HV2", "Hover cue", false),
  "hover.grid": num("HV3", "Blocks per axis", { min: 4, max: 64, step: 1 }, 22),
  "hover.radius": num("HV3", "Push radius, blocks", { min: 1, max: 12, step: 0.5 }, 4),
  "hover.strength": num("HV3", "Strength", times(0, 3, 0.05), 0.6),
  "hover.aberration": num("HV3", "RGB split", share(), 0.12),
  "hover.trail": num("HV3", "Trail", share(0.01, 0.5, 0.99), 0.93),
})
