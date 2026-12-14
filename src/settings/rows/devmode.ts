import { bool, defineRows, opt } from "../spec.ts"

export const rows = defineRows({
  "dev.statsCorner": opt("DV3", "Stats.js corner", ["top-left", "top-right", "bottom-left", "bottom-right"], "top-left"),
  "dev.paneOpen": bool("DV4", "Pane starts open", false),
})
