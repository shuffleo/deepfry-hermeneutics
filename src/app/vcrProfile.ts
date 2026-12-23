import type { Settings } from "@/settings/registry"
import { cubicBezier, type Ease } from "@/model/ease"

export type VcrMode = "idle" | "switch" | "shuttle"
export type VcrProfile = {
  roll: number; rollMs: number; vignette: number; scanlines: number
  opacity: number; tracking: number; age: number; wobble: number; snow: number; blur: number
}

export const OFF: VcrProfile = {
  roll: 0, rollMs: 1000, vignette: 0, scanlines: 0,
  opacity: 0, tracking: 300, age: 0, wobble: 0, snow: 0, blur: 0,
}

export function vcrMode(switching: boolean, shuttling: boolean): VcrMode {
  return switching ? "switch" : shuttling ? "shuttle" : "idle"
}

export function profileOf(s: Readonly<Settings>, mode: VcrMode, reduced = false): VcrProfile {
  if (!s["vcr.enabled"]) return OFF
  const key = `vcr.${mode}` as const
  return {
    roll: reduced ? 0 : Number(s[`${key}.roll`]),
    rollMs: s[`${key}.rollMs`],
    vignette: Number(s[`${key}.vignette`]),
    scanlines: Number(s[`${key}.scanlines`]),
    opacity: s[`${key}.trackingEnabled`] ? s[`${key}.opacity`] : 0,
    tracking: s[`${key}.tracking`],
    age: s[`${key}.age`],
    wobble: reduced ? 0 : Number(s[`${key}.wobble`]),
    snow: s[`${key}.snow`] ? s[`${key}.snowOpacity`] * (reduced ? 0.3 : 1) : 0,
    blur: s[`${key}.blur`],
  }
}

// Interpolate from the last rendered profile, including interrupted transitions.
export function blendVcr(from: VcrProfile, to: VcrProfile, elapsed: number, duration: number, ease: Ease): VcrProfile {
  if (duration <= 0 || elapsed >= duration) return to
  if (elapsed <= 0) return from
  const p = Math.max(0, Math.min(1, cubicBezier(ease)(elapsed / duration)))
  return Object.fromEntries(Object.keys(to).map((key) => {
    const k = key as keyof VcrProfile
    return [k, from[k] + (to[k] - from[k]) * p]
  })) as VcrProfile
}
