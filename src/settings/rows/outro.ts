import { OUTRO_VARIANTS } from "../../model/phase.ts"
import { defineRows, ms, num, opt, pct, share, times } from "../spec.ts"

const GSAP_EASES = [
  "none",
  "power1.in",
  "power1.out",
  "power1.inOut",
  "power2.in",
  "power2.out",
  "power2.inOut",
  "power3.in",
  "power3.out",
  "power3.inOut",
  "power4.in",
  "power4.out",
  "power4.inOut",
  "sine.in",
  "sine.out",
  "sine.inOut",
  "expo.in",
  "expo.out",
  "expo.inOut",
  "circ.in",
  "circ.out",
  "circ.inOut",
] as const

const stack = { sub: "stack-grid" }
const trail = { sub: "magnify-trail" }
const spiral = { sub: "spiral" }
const depth = { sub: "depth" }
const sheet = { sub: "contact-sheet" }
const mahjong = { sub: "mahjong" }
const crt = { sub: "crt-off" }

export const rows = defineRows({
  "outro.variant": opt("OT1", "Variant", OUTRO_VARIANTS, "stack-grid"),
  "outro.pace": num("OT4", "Pace", times(0.5, 2, 0.05), 1),
  "outro.stack-grid.columns": num("OT6", "Columns", { min: 2, max: 16, step: 1, ...stack }, 8),
  "outro.stack-grid.scatter": num("OT6", "Scatter", { ...pct(0, 60), ...stack }, 20),
  "outro.stack-grid.rotation": num("OT6", "Rotation", { min: 0, max: 45, step: 1, unit: "°", ...stack }, 10),
  "outro.stack-grid.seed": num("OT6", "Seed", { min: 0, max: 9999, step: 1, ...stack }, 1),
  "outro.stack-grid.gridMs": num("OT6", "Grid", { ...ms(4000, 50, 100), ...stack }, 900),
  "outro.stack-grid.clusterMs": num("OT6", "Cluster", { ...ms(4000, 50, 100), ...stack }, 700),
  "outro.stack-grid.dealMs": num("OT6", "Deal", { ...ms(4000, 50, 100), ...stack }, 1100),
  "outro.stack-grid.spread": num("OT7", "Spread", { ...ms(3000, 50), ...stack }, 600),
  "outro.stack-grid.spreadEase": opt("OT7", "Spread ease", GSAP_EASES, "power2.out", stack),
  "outro.magnify-trail.magnify": num("OT6", "Magnify", { ...times(1, 3, 0.05), ...trail }, 1.7),
  "outro.magnify-trail.slant": num("OT6", "Slant", { ...share(), ...trail }, 0.3),
  "outro.magnify-trail.tilt": num("OT6", "Tilt", { min: 0, max: 90, step: 1, unit: "°", ...trail }, 45),
  "outro.magnify-trail.ms": num("OT6", "Length", { ...ms(6000, 50, 300), ...trail }, 1800),
  "outro.spiral.radius": num("OT6", "Radius", { min: 1, max: 20, step: 0.5, ...spiral }, 5),
  "outro.spiral.turnAngle": num("OT6", "Turn angle", { min: 0, max: 180, step: 1, unit: "°", ...spiral }, 46),
  "outro.spiral.turns": num("OT6", "Turns", { min: 0.25, max: 5, step: 0.25, ...spiral }, 1.5),
  "outro.spiral.lensBlur": num("OT6", "Lens blur", { ...share(), ...spiral }, 0.4),
  "outro.spiral.ms": num("OT6", "Length", { ...ms(6000, 50, 300), ...spiral }, 2200),
  "outro.depth.planeGap": num("OT6", "Plane gap", { min: 0.5, max: 20, step: 0.5, ...depth }, 5),
  "outro.depth.blurMax": num("OT6", "Blur max", { ...share(), ...depth }, 0.6),
  "outro.depth.pullMs": num("OT6", "Pull back", { ...ms(4000, 50, 100), ...depth }, 1400),
  "outro.depth.landMs": num("OT6", "Land", { ...ms(4000, 50, 100), ...depth }, 900),
  "outro.depth.spread": num("OT7", "Spread", { ...ms(3000, 50), ...depth }, 500),
  "outro.depth.spreadEase": opt("OT7", "Spread ease", GSAP_EASES, "power2.out", depth),
  "outro.contact-sheet.rowLen": num("OT6", "Frames per row", { min: 5, max: 25, step: 1, ...sheet }, 10),
  "outro.contact-sheet.sheetMs": num("OT6", "Sheet", { ...ms(4000, 50, 100), ...sheet }, 600),
  "outro.contact-sheet.pencilMs": num("OT6", "Grease pencil", { ...ms(4000, 50, 100), ...sheet }, 500),
  "outro.contact-sheet.slideMs": num("OT6", "Slide", { ...ms(4000, 50, 100), ...sheet }, 1200),
  "outro.contact-sheet.spread": num("OT7", "Spread", { ...ms(3000, 50), ...sheet }, 400),
  "outro.contact-sheet.spreadEase": opt("OT7", "Spread ease", GSAP_EASES, "power1.in", sheet),
  "outro.mahjong.seed": num("OT6", "Seed", { min: 0, max: 9999, step: 1, ...mahjong }, 7),
  "outro.mahjong.shuffleMs": num("OT6", "Shuffle", { ...ms(4000, 50, 100), ...mahjong }, 1000),
  "outro.mahjong.swirl": num("OT6", "Swirl", { ...share(0.05, 0, 2), ...mahjong }, 0.6),
  "outro.mahjong.flipMs": num("OT6", "Flip", { ...ms(2000, 10, 50), ...mahjong }, 400),
  "outro.mahjong.spread": num("OT7", "Spread", { ...ms(3000, 50), ...mahjong }, 700),
  "outro.mahjong.spreadEase": opt("OT7", "Spread ease", GSAP_EASES, "power2.out", mahjong),
  "outro.crt-off.collapseMs": num("OT6", "Collapse", { ...ms(2000, 10, 50), ...crt }, 300),
  "outro.crt-off.glow": num("OT6", "Glow", { ...share(0.05, 0, 3), ...crt }, 1.2),
  "outro.crt-off.openMs": num("OT6", "Open", { ...ms(4000, 50, 100), ...crt }, 700),
  "outro.crt-off.spread": num("OT7", "Spread", { ...ms(3000, 50), ...crt }, 500),
  "outro.crt-off.spreadEase": opt("OT7", "Spread ease", GSAP_EASES, "power3.out", crt),
})
