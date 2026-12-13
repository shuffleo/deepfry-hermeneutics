import { collectKeyed, type Keyed } from "./parts"

// Each file in ./keys exports `part: { order, Component }`, where Component registers its shortcuts and renders nothing.
export const KEYS: Keyed[] = collectKeyed(import.meta.glob(["./keys/*.{ts,tsx}", "!./keys/*.test.*"], { eager: true }))

export function Keymap() {
  return (
    <>
      {KEYS.map(({ Component }, i) => (
        <Component key={i} />
      ))}
    </>
  )
}
