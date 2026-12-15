import { bool, defineRows, ms, num, opt, px, readonly, share } from "../spec.ts"

export const rows = defineRows({
  "intro.typeCps": num("IN2", "Characters per second", { min: 5, max: 120, step: 1 }, 28),
  "intro.typeJitter": num("IN2", "Jitter", share(), 0.35),
  "intro.typePunctMs": num("IN2", "Pause after punctuation", ms(600), 180),
  "intro.typeSeed": num("IN2", "Seed", { min: 0, max: 9999, step: 1 }, 7),
  "intro.caretStyle": opt("IN3", "Caret", ["line", "block", "underscore"], "line"),
  "intro.caretMs": num("IN3", "Caret blink", ms(1200, 10, 200), 530),
  "intro.breathMs": num("IN4", "Send breath", ms(6000, 100, 600), 2400),
  "intro.glowMax": num("IN4", "Send glow", share(), 0.8),
  "intro.revealMs": num("IN5", "Develop reveal", ms(4000, 50, 200), 1400),
  "intro.revealBlurPx": num("IN5", "Develop blur", px(0, 20, 0.5), 6),
  "intro.autoTypeUntil": num("IN7", "Type auto rounds up to round", { min: 3, max: 50, step: 1 }, 6),
  "intro.ramp": readonly("IN8", "Speed ramp, Theatre", "src/motion/theatre-state.json"),
  "intro.everyVisit": bool("IN9", "Every visit", true),
  "intro.minIntervalMs": num("IN12", "Auto interval floor", ms(2000, 1, 167), 200),
  "intro.scheme": opt("IN13", "Color scheme", ["system", "light", "dark"], "system"),
})
