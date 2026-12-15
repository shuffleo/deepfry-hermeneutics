import { bool, defineRows, ms, num } from "../spec.ts"

export const rows = defineRows({
  "about.pauses": bool("AB1", "Pauses playback", true),
  "about.openMs": num("AB2", "Open", ms(1000), 360),
  "about.closeMs": num("AB2", "Close", ms(1000), 240),
})
