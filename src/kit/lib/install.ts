// Vendored from spec-01@b8f91b6 by scripts/vendor.ts. Change scripts/vendor/spec-01.json and rerun it; do not edit.
import { installBlockCaret } from "@/kit/lib/block-caret"
import { installHaptics } from "@/kit/lib/haptics"
import { installInputModality } from "@/kit/lib/input-modality"
import { installSafariTabbing } from "@/kit/lib/safari-tabbing"

// The page-wide behaviors the skin relies on: the block caret, haptics,
// keyboard-only focus rings and Safari's Tab order. Each listens at
// the document, so they're installed once, however many roots there are.
let installed = false

function installHardware() {
  if (installed || typeof document === "undefined") return
  installed = true
  installBlockCaret()
  installHaptics()
  installSafariTabbing()
  installInputModality()
}

export { installHardware }
