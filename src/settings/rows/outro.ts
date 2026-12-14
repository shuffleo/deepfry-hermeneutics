import { defineRows, ms, num, opt } from "../spec.ts"

export const GSAP_EASES = [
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

export const rows = defineRows({
  "outro.seed": num("OT1", "Shuffle seed", { min: 0, max: 9999, step: 1 }, 1),
  "outro.breathMs": num("OT2", "Breath", ms(6000, 100, 600), 2400),
  "outro.panMs": num("OT3", "Pan", ms(4000, 50, 200), 1200),
  "outro.panEase": opt("OT3", "Pan ease", GSAP_EASES, "power2.inOut"),
  "outro.gatherMs": num("OT4", "Gather", ms(4000, 50, 100), 900),
  "outro.spread": num("OT4", "Spread", ms(3000, 50), 600),
  "outro.spreadEase": opt("OT4", "Spread ease", GSAP_EASES, "power2.out"),
  "outro.skipPanMs": num("OT5", "Short pan", ms(2000, 10, 100), 400),
})
