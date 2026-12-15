// Vendored from spec-01@b8f91b6 by scripts/vendor.ts. Change scripts/vendor/spec-01.json and rerun it; do not edit.
import * as React from "react"
import { installHardware } from "@/kit/lib/install"
import "@/kit/ui/hardware/skin.css"
import "@/kit/fonts.css"

// The root of the hardware skin. Everything inside it is styled by the skin,
// and the page-wide behaviors it relies on (haptics, sounds, keyboard-only
// focus rings, the block caret) are installed once.
//
// The key color is an OKLCH lightness, chroma and hue, as `--theme-l`,
// `--theme-c` and `--theme-h`; without them the keys are black.
function Hardware({
  keyColor,
  style,
  ...props
}: React.ComponentProps<"div"> & { keyColor?: { l: number; c: number; h: number } }) {
  React.useEffect(installHardware, [])
  const theme = keyColor && ({ "--theme-l": keyColor.l, "--theme-c": keyColor.c, "--theme-h": keyColor.h } as React.CSSProperties)
  return <div data-skin="hardware" style={{ ...theme, ...style }} {...props} />
}

export { Hardware }
