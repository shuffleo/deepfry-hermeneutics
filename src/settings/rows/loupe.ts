import { bool, color, defineRows, ms, num, pct, px, share, times } from "../spec.ts"

export const rows = defineRows({
  "loupe.inMs": num("LP2", "Scale in", ms(1000), 320),
  "loupe.overshoot": num("LP2", "Scale in overshoot", { min: 1, max: 3, step: 0.05 }, 1.4),
  "loupe.outMs": num("LP2", "Scale out", ms(600), 160),
  "loupe.radius": num("LP3", "Radius", share(0.01, 0.06, 0.4), 0.16),
  "loupe.zoom": num("LP4", "Zoom", times(1, 8, 0.1), 2.5),
  "loupe.zoomMax": num("LP4", "Zoom max", times(2, 16, 0.5), 8),
  "loupe.exp": num("LP5", "Glass exponent", { min: 1, max: 100, step: 1 }, 35),
  "loupe.rimPx": num("LP6", "Rim", px(0, 12, 0.5), 5),
  "loupe.rimColor": color("LP6", "Rim color", "#b8bcc2"),
  "loupe.shadow": num("LP6", "Shadow", share(), 0.35),
  "loupe.highlight": num("LP6", "Highlight", share(), 0.2),
  "loupe.readout": bool("LP6", "Zoom readout", true),
  "loupe.keyStep": num("LP12", "Key step", pct(0.1, 5, 0.1), 1),
  "loupe.keyStepShift": num("LP12", "Key step with Shift", pct(1, 25), 10),
  "loupe.crosshair": bool("LP10", "Crosshair", false),
  "loupe.persist": bool("LP11", "Stays up", true),
})
