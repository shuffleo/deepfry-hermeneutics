import { defineRows, num } from "../spec.ts"

// The page wheel is the analyzer's only timeline (TL1). The demo timelines' rows live in src/demo/settings.ts (TL7).
export const rows = defineRows({
  "scrub.thumbAboveFps": num("TL5", "Thumbs above", { min: 1, max: 60, step: 1, unit: "fps" }, 12),
})
