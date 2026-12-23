import { bool, defineRows, num, opt, px, share } from "../spec.ts"

export const rows = defineRows({
  "panel.third": opt("PN3", "Third tab", ["logs", "contrast", "counts", "four", "five"], "logs"),
  "panel.names": opt("PN6", "Readout names", ["figma", "narrative", "both"], "figma"),
  "chart.h": num("PN7", "Chart height", px(48, 160), 72),
  "chart.ruptures": bool("PN7", "Rupture ticks on DECAY", false),
  "chart.ruptureBelow": num("PN7", "Rupture below step SSIM", share(), 0.5),
  "panel.notes": bool("PN9", "Show Notes", false),
  "panel.follow": bool("PN10", "Findings follow playback", true),
})
