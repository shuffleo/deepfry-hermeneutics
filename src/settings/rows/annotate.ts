import { bool, defineRows, ms, num } from "../spec.ts"

export const rows = defineRows({
  // Default 7: Record is developer mode's, on desktops only. On, every desktop visitor records into their browser.
  "record.public": bool("DV5", "Record for every desktop visitor", false),
  "record.doubleTapMs": num("DV7", "Double tap to edit, within", ms(800, 10, 200), 400),
})
