import { defineRows, ms, num } from "../spec.ts"

export const rows = defineRows({
  "a11y.reducedFadeMs": num("AX1", "Reduced motion fade", ms(600), 150),
})
