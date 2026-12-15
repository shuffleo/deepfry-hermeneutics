import { defineRows, ease, num, opt, pct, share } from "../spec.ts"

export const rows = defineRows({
  "image.style": opt("MD2", "Transition style", ["crossfade", "push", "displace"], "push"),
  "image.pushScale": num("MD2", "Push scale", pct(0, 10, 0.5), 3),
  "image.displaceAmt": num("MD2", "Displace amount", share(), 0.1),
  "image.ease": ease("MD3", "Transition ease", [0.42, 0, 0.58, 1]),
  "decode.radius.touch": num("MD5", "Decode radius, touch", { min: 0, max: 5, step: 1 }, 1),
  "decode.radius.desktop": num("MD5", "Decode radius, desktop", { min: 0, max: 8, step: 1 }, 3),
  "decode.recent.touch": num("MD5", "Recent taps kept, touch", { min: 0, max: 8, step: 1 }, 2),
  "decode.recent.desktop": num("MD5", "Recent taps kept, desktop", { min: 0, max: 12, step: 1 }, 4),
})
