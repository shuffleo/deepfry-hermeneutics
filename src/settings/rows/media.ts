import { defineRows, ease, num } from "../spec.ts"

export const rows = defineRows({
  "image.ease": ease("MD2", "Crossfade ease", [0.42, 0, 0.58, 1]),
  "decode.radius.touch": num("MD3", "Decode radius, touch", { min: 0, max: 5, step: 1 }, 1),
  "decode.radius.desktop": num("MD3", "Decode radius, desktop", { min: 0, max: 8, step: 1 }, 3),
  "decode.recent.touch": num("MD3", "Recent taps kept, touch", { min: 0, max: 8, step: 1 }, 2),
  "decode.recent.desktop": num("MD3", "Recent taps kept, desktop", { min: 0, max: 12, step: 1 }, 4),
})
